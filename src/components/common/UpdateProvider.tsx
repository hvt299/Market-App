import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Download } from 'lucide-react-native';
import * as Application from 'expo-application';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { due, newer, parseRelease, Release } from '../../services/updateService';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS } from '../../theme/typography';

const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const version = (expoGo ? null : Application.nativeApplicationVersion) ?? Constants.expoConfig?.version;
const build = !expoGo && Application.nativeBuildVersion;
export const versionLabel = (version ? 'v' + version : '—') + (build ? ' (Build ' + build + ')' : '');
export const updatePrefix = 'app_update:';
const checked = updatePrefix + 'checked:' + version;
const skipped = updatePrefix + 'skipped';
const UpdateContext = createContext({ checking: false, check: () => {}, available: false });
export const useAppUpdate = () => useContext(UpdateContext);

export async function openPage(url: string) {
    try {
        await Linking.openURL(url);
    } catch {
        Alert.alert('Không thể mở GitHub', 'Vui lòng kiểm tra trình duyệt và thử lại.');
    }
}

export function UpdateProvider({ children }: React.PropsWithChildren) {
    const [release, setRelease] = useState<Release | null>(null);
    const [available, setAvailable] = useState(false);
    const [checking, setChecking] = useState(false);
    const busy = useRef(false);
    const { colors } = useTheme();

    const check = useCallback(async (manual = false) => {
        if (Platform.OS !== 'android' || busy.current || release) return;
        busy.current = true;
        try {
            if (!manual && !due(await AsyncStorage.getItem(checked), Date.now())) return;
            setChecking(true);
            if (!version) throw new Error('Missing version');
            const { data } = await axios.get('https://api.github.com/repos/hvt299/Market-App/releases/latest', {
                timeout: 10000,
                headers: { Accept: 'application/vnd.github+json' },
            });
            const next = parseRelease(data, version);
            const ignored = manual ? null : await AsyncStorage.getItem(skipped);
            await AsyncStorage.setItem(checked, String(Date.now())).catch(() => {});
            setAvailable(!!next);
            if (next && (!ignored || newer(next.version, ignored))) setRelease(next);
            if (!next && manual) Alert.alert('Market App', 'Không có bản cập nhật Android mới hơn.');
        } catch {
            if (manual) Alert.alert('Không thể kiểm tra cập nhật', 'Vui lòng kiểm tra kết nối mạng và thử lại sau.');
        } finally {
            busy.current = false;
            setChecking(false);
        }
    }, [release]);

    useEffect(() => {
        if (Platform.OS !== 'android' || release) return;
        void check();
        const listener = AppState.addEventListener('change', state => {
            if (state === 'active') void check();
        });
        return () => listener.remove();
    }, [check, release]);

    async function dismiss(skip = false) {
        if (!release) return;
        try {
            if (skip) await AsyncStorage.setItem(skipped, release.version);
            await AsyncStorage.setItem(checked, String(Date.now()));
        } catch {
            Alert.alert('Không thể lưu tùy chọn', 'Ứng dụng có thể nhắc lại khi bạn mở lần sau.');
        }
        setRelease(null);
    }

    return (
        <UpdateContext.Provider value={{ checking, available, check: () => void check(true) }}>
            {children}
            {release && (
                <Modal transparent animationType="fade" onRequestClose={() => dismiss()}>
                    <View style={styles.backdrop}>
                        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <ScrollView contentContainerStyle={styles.content}>
                                <View style={[styles.icon, { backgroundColor: colors.surfaceSubtle }]}>
                                    <Download color={colors.primary} size={26} />
                                </View>
                                <Text style={[styles.title, { color: colors.textPrimary }]}>Đã có phiên bản mới</Text>
                                <Text style={[styles.version, { color: colors.primary }]}>Market App  v{version}  →  v{release.version}</Text>
                                {!!release.notes && <Text style={[styles.label, { color: colors.textPrimary }]}>Có gì mới?</Text>}
                                <Text style={[styles.body, { color: colors.textSecondary }]}>
                                    {release.notes || 'Mở GitHub để xem thay đổi và tải tệp APK cho Android.'}
                                </Text>
                                <TouchableOpacity accessibilityRole="button" style={styles.primary}
                                    onPress={() => { void dismiss(); void openPage(release.url); }}>
                                    <Text style={[styles.label, { color: '#FFFFFF' }]}>Cập nhật ngay</Text>
                                </TouchableOpacity>
                                <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={() => dismiss()}>
                                    <Text style={[styles.label, { color: colors.primary }]}>Để sau</Text>
                                </TouchableOpacity>
                                <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={() => dismiss(true)}>
                                    <Text style={[styles.body, { color: colors.textSecondary }]}>Bỏ qua phiên bản này</Text>
                                </TouchableOpacity>
                            </ScrollView>
                        </View>
                    </View>
                </Modal>
            )}
        </UpdateContext.Provider>
    );
}

const styles = StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(6,12,25,0.62)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    card: { width: '100%', maxWidth: 400, maxHeight: '90%', borderRadius: 24, borderWidth: 1, overflow: 'hidden' },
    content: { padding: 22, paddingBottom: 10 },
    icon: { padding: 14, borderRadius: 18, alignSelf: 'center', marginBottom: 12 },
    title: { fontFamily: FONTS.bold, fontSize: 20, textAlign: 'center' },
    version: { fontFamily: FONTS.semiBold, fontSize: 14, textAlign: 'center', marginTop: 6, marginBottom: 18 },
    body: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22 },
    label: { fontFamily: FONTS.semiBold, fontSize: 15 },
    primary: { backgroundColor: '#2563EB', padding: 14, alignItems: 'center', borderRadius: 14, marginTop: 20 },
    action: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
