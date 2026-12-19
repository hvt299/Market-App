export const repo = 'https://github.com/hvt299/Market-App';
export const day = 86400000;

export type Release = { version: string; url: string; notes: string };

function parts(version: string) {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
        throw new Error('Invalid stable version');
    }
    const values = version.split('.').map(Number);
    if (!values.every(Number.isSafeInteger)) throw new Error('Invalid version');
    return values;
}

export function newer(candidate: string, installed: string) {
    const a = parts(candidate);
    const b = parts(installed);
    return (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) > 0;
}

export function due(last: string | null, now: number) {
    const elapsed = now - Number(last);
    return !last || !(elapsed >= 0 && elapsed < day);
}

type GithubRelease = {
    tag_name: string;
    draft: boolean;
    prerelease: boolean;
    body?: string | null;
    assets: { name: string; state: string; size: number }[];
};

export function parseRelease(data: GithubRelease, installed: string): Release | null {
    if (data.draft || data.prerelease) return null;
    const version = data.tag_name.replace(/^v/, '');
    if (!newer(version, installed)) return null;
    if (!data.assets.some(a => a.state === 'uploaded' && a.size > 0 && /\.apk$/i.test(a.name))) {
        return null;
    }
    const lines = (data.body ?? '').split(/\r?\n/);
    const start = lines.findIndex(line => /^##\s+.*(changelog|có gì mới|thay đổi|what.s new)/i.test(line));
    const notes = [];
    if (start >= 0) {
        for (const line of lines.slice(start + 1)) {
            if (/^#{1,2}\s/.test(line)) break;
            if (line.trim()) notes.push(line.trim().replace(/^[-*] /, '• ').replace(/\*\*|`/g, ''));
            if (notes.length === 6) break;
        }
    }
    return { version, url: repo + '/releases/tag/' + data.tag_name, notes: notes.join('\n').slice(0, 600) };
}
