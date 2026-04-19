import { useState, useEffect } from 'react';

const LEGACY_CORE_COLOR_KEY = 'dashboard-core-color';
const LEGACY_GLOW_INTENSITY_KEY = 'dashboard-core-glow';

export function useTheme() {
    const [theme, setTheme] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('theme');
            if (saved) return saved;
            return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        return 'light';
    });

    useEffect(() => {
        const root = window.document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        const root = window.document.documentElement;
        delete root.dataset.coreColor;
        delete root.dataset.coreGlow;
        localStorage.removeItem(LEGACY_CORE_COLOR_KEY);
        localStorage.removeItem(LEGACY_GLOW_INTENSITY_KEY);
    }, []);

    const toggleTheme = () => {
        setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
    };

    return {
        theme,
        toggleTheme,
        setTheme,
    };
}
