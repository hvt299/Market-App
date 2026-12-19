import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Text, StyleSheet, Animated, ScrollView, TouchableOpacity, Easing } from 'react-native';
import { TrendingUp, TrendingDown, Minus, Flame, Droplet, Coins, DollarSign } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS } from '../../theme/typography';

export interface MarqueeItem {
    id: string;
    label: string;
    value: string;
    changeText?: string;
    isUp?: boolean;
    isDown?: boolean;
    category: 'gas' | 'gold' | 'silver' | 'currency';
    tickerTitle?: string;
}

interface MarketMarqueeProps {
    items: MarqueeItem[];
    onPressItem: (category: 'gas' | 'gold' | 'silver' | 'currency') => void;
}

interface TickerGroup {
    key: string;
    leadTitle: string;
    shortTag: string;
    color: string;
    category: 'gas' | 'gold' | 'silver' | 'currency';
    items: MarqueeItem[];
}

const TICKER_SPEED_PX_PER_SEC = 58;
const CARD_GAP = 10;

const getGroupMeta = (item: MarqueeItem): Omit<TickerGroup, 'items'> => {
    const title = (item.tickerTitle || '').toUpperCase();
    const labelLower = item.label.toLowerCase();

    if (title.includes('DẦU') || labelLower.includes('dầu')) {
        return {
            key: 'oil',
            leadTitle: 'DẦU DO',
            shortTag: 'DẦU DO',
            color: '#0284C7',
            category: 'gas',
        };
    }

    if (title.includes('GAS') || labelLower.includes('gas')) {
        return {
            key: 'lpg',
            leadTitle: 'GAS PETROLIMEX',
            shortTag: 'GAS',
            color: '#EA580C',
            category: 'gas',
        };
    }

    if (item.category === 'gas' || title.includes('XĂNG')) {
        return {
            key: 'gas',
            leadTitle: 'XĂNG DẦU',
            shortTag: 'XĂNG',
            color: '#EA580C',
            category: 'gas',
        };
    }

    if (item.category === 'silver' || title.includes('BẠC') || labelLower.includes('bạc')) {
        return {
            key: 'silver',
            leadTitle: 'GIÁ BẠC',
            shortTag: 'BẠC',
            color: '#64748B',
            category: 'silver',
        };
    }

    if (item.category === 'gold' || title.includes('VÀNG')) {
        return {
            key: 'gold',
            leadTitle: 'GIÁ VÀNG',
            shortTag: 'VÀNG',
            color: '#D97706',
            category: 'gold',
        };
    }

    return {
        key: 'currency',
        leadTitle: 'TỶ GIÁ VCB',
        shortTag: 'VCB',
        color: '#059669',
        category: 'currency',
    };
};

const renderLeadIcon = (key: string, size: number, color: string) => {
    switch (key) {
        case 'oil':
            return <Droplet size={size} color={color} strokeWidth={2.5} />;
        case 'lpg':
        case 'gas':
            return <Flame size={size} color={color} strokeWidth={2.5} />;
        case 'silver':
        case 'gold':
            return <Coins size={size} color={color} strokeWidth={2.5} />;
        default:
            return <DollarSign size={size} color={color} strokeWidth={2.5} />;
    }
};

export const MarketMarquee: React.FC<MarketMarqueeProps> = ({ items, onPressItem }) => {
    const { colors } = useTheme();

    // Group items sequentially by ticker title so the title only changes when all items of that group finish scrolling
    const groups = useMemo<TickerGroup[]>(() => {
        if (!items || items.length === 0) return [];
        const grouped: TickerGroup[] = [];
        const map = new Map<string, TickerGroup>();

        items.forEach((item) => {
            const meta = getGroupMeta(item);
            let group = map.get(meta.key);
            if (!group) {
                group = { ...meta, items: [] };
                map.set(meta.key, group);
                grouped.push(group);
            }
            group.items.push(item);
        });

        return grouped;
    }, [items]);

    const [groupIndex, setGroupIndex] = useState(0);
    const [trackWidth, setTrackWidth] = useState(0);
    const [measurement, setMeasurement] = useState({ key: '', width: 0 });
    const currentGroup = groups[groupIndex % groups.length];
    const key = currentGroup?.key;
    const groupWidth = measurement.key === key ? measurement.width : 0;
    const animatedX = useRef(new Animated.Value(0)).current;
    const titleFade = useRef(new Animated.Value(1)).current;

    // A refresh can add groups without triggering another layout of the active row.
    // Keep its measurement and restart only when the actual geometry changes.
    useEffect(() => {
        if (!key || !trackWidth || !groupWidth) return;
        let active = true;
        animatedX.setValue(trackWidth);
        titleFade.setValue(1);
        const slide = Animated.timing(animatedX, {
            toValue: -groupWidth,
            duration: Math.round(1000 * (trackWidth + groupWidth) / TICKER_SPEED_PX_PER_SEC),
            easing: Easing.linear,
            isInteraction: false,
            useNativeDriver: true,
        });
        const animation = groups.length === 1 ? Animated.loop(slide) : Animated.sequence([
            slide,
            Animated.timing(titleFade, {
                toValue: 0, duration: 150, isInteraction: false, useNativeDriver: true,
            }),
        ]);
        animation.start(({ finished }) => {
            if (active && finished) setGroupIndex(i => (i + 1) % groups.length);
        });
        return () => {
            active = false;
            animation.stop();
            titleFade.setValue(1);
        };
    }, [key, groups.length, trackWidth, groupWidth, animatedX, titleFade]);

    if (!currentGroup) return null;

    return (
        <View style={styles.wrapper}>
            {/* Category-Synced Lead Title Badge */}
            <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => onPressItem(currentGroup.category)}
                style={[
                    styles.leadBadge,
                    {
                        backgroundColor: currentGroup.color,
                    },
                ]}
            >
                <View style={styles.liveDot} />

                <Animated.View
                    style={[
                        styles.leadContent,
                        {
                            opacity: titleFade,
                        },
                    ]}
                >
                    {renderLeadIcon(currentGroup.key, 12, '#FFFFFF')}
                    <Text style={styles.leadTitleText} numberOfLines={1}>
                        {currentGroup.leadTitle}
                    </Text>
                </Animated.View>
            </TouchableOpacity>

            {/* News Ticker Track: items scroll right-to-left trailing one another */}
            <ScrollView
                horizontal
                scrollEnabled={false}
                showsHorizontalScrollIndicator={false}
                removeClippedSubviews={false}
                style={styles.marqueeTrack}
                onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
            >
                <Animated.View
                    key={currentGroup.key}
                    onLayout={e => setMeasurement({ key: currentGroup.key, width: e.nativeEvent.layout.width })}
                    style={[
                        styles.animatedContainer,
                        {
                            opacity: trackWidth > 0 && groupWidth > 0 ? 1 : 0,
                            transform: [{ translateX: animatedX }],
                        },
                    ]}
                >
                    {currentGroup.items.map((item, index) => {
                        const meta = getGroupMeta(item);
                        const currencyCode =
                            meta.key === 'currency'
                                ? (item.tickerTitle || '').replace('TỶ GIÁ', '').trim() || 'VCB'
                                : meta.shortTag;

                        const trendColor = item.isUp
                            ? colors.upColor
                            : item.isDown
                            ? colors.downColor
                            : colors.textSecondary;

                        return (
                            <TouchableOpacity
                                key={`${item.id}-${index}`}
                                onPress={() => onPressItem(item.category)}
                                activeOpacity={0.78}
                                style={[
                                    styles.tickerCard,
                                    {
                                        marginRight: index === currentGroup.items.length - 1 ? 0 : CARD_GAP,
                                        borderColor: colors.border,
                                        backgroundColor: colors.surface,
                                        borderLeftColor: meta.color,
                                    },
                                ]}
                            >
                                <View
                                    style={[
                                        styles.categoryTag,
                                        { backgroundColor: `${meta.color}18`, borderColor: `${meta.color}35` },
                                    ]}
                                >
                                    {renderLeadIcon(meta.key, 11, meta.color)}
                                    <Text style={[styles.categoryLabel, { color: meta.color }]}>
                                        {currencyCode}
                                    </Text>
                                </View>

                                <Text style={[styles.itemLabel, { color: colors.textPrimary }]}>
                                    {item.label}
                                </Text>

                                <Text style={[styles.dotDivider, { color: colors.border }]}>•</Text>

                                <Text style={[styles.itemValue, { color: colors.primary }]}>
                                    {item.value}
                                </Text>

                                {item.changeText && (
                                    <View style={[styles.trendPill, { backgroundColor: `${trendColor}18` }]}>
                                        {item.isUp ? (
                                            <TrendingUp size={9.5} color={trendColor} strokeWidth={2.5} />
                                        ) : item.isDown ? (
                                            <TrendingDown size={9.5} color={trendColor} strokeWidth={2.5} />
                                        ) : (
                                            <Minus size={9.5} color={trendColor} strokeWidth={2.5} />
                                        )}
                                        <Text style={[styles.trendText, { color: trendColor }]}>
                                            {item.changeText}
                                        </Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    })}
                </Animated.View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        height: 38,
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 16,
        marginBottom: 14,
    },
    leadBadge: {
        height: 38,
        minWidth: 112,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        marginRight: 8,
        borderTopLeftRadius: 13,
        borderBottomRightRadius: 13,
        borderTopRightRadius: 3,
        borderBottomLeftRadius: 3,
        borderLeftWidth: 3.5,
        borderLeftColor: '#FFFFFF',
        gap: 6,
        zIndex: 5,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.15,
        shadowRadius: 2,
    },
    liveDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#FFFFFF',
    },
    leadContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    leadTitleText: {
        fontFamily: FONTS.extraBold,
        fontSize: 10,
        color: '#FFFFFF',
        letterSpacing: 0.5,
    },
    marqueeTrack: {
        flex: 1,
        height: 38,
        position: 'relative',
        overflow: 'hidden',
    },
    animatedContainer: {
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
    },
    tickerCard: {
        height: 38,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 11,
        borderTopLeftRadius: 13,
        borderBottomRightRadius: 13,
        borderTopRightRadius: 3,
        borderBottomLeftRadius: 3,
        borderWidth: 1,
        borderLeftWidth: 3.5,
    },
    categoryTag: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        paddingVertical: 2.5,
        borderTopLeftRadius: 6,
        borderBottomRightRadius: 6,
        borderTopRightRadius: 2,
        borderBottomLeftRadius: 2,
        borderWidth: 0.8,
        gap: 3.5,
    },
    categoryLabel: {
        fontFamily: FONTS.extraBold,
        fontSize: 9,
        letterSpacing: 0.3,
    },
    itemLabel: {
        fontFamily: FONTS.bold,
        fontSize: 11.5,
        marginLeft: 8,
    },
    dotDivider: {
        fontSize: 12,
        marginHorizontal: 6,
    },
    itemValue: {
        fontFamily: FONTS.extraBold,
        fontSize: 12.5,
        letterSpacing: -0.2,
    },
    trendPill: {
        marginLeft: 8,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 5.5,
        paddingVertical: 2.5,
        borderTopLeftRadius: 5,
        borderBottomRightRadius: 5,
        borderTopRightRadius: 2,
        borderBottomLeftRadius: 2,
        gap: 2.5,
    },
    trendText: {
        fontFamily: FONTS.bold,
        fontSize: 8.5,
    },
});
