import React, { createContext, useContext, useEffect, useState } from "react";

interface RouterContextType {
    pathname: string;
    push: (url: string) => void;
}

const RouterContext = createContext<RouterContextType>({
    pathname: "/",
    push: () => {},
});

function getNormalizedPath(): string {
    if (typeof window === "undefined") return "/";
    // support both hash routing #/calls and pathname /calls
    const hash = window.location.hash.replace(/^#/, "");
    if (hash && hash.startsWith("/")) {
        return hash;
    }
    return window.location.pathname || "/";
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
    const [pathname, setPathname] = useState<string>(getNormalizedPath());

    useEffect(() => {
        const handleLocationChange = () => {
            setPathname(getNormalizedPath());
        };

        window.addEventListener("popstate", handleLocationChange);
        window.addEventListener("hashchange", handleLocationChange);

        return () => {
            window.removeEventListener("popstate", handleLocationChange);
            window.removeEventListener("hashchange", handleLocationChange);
        };
    }, []);

    const push = (url: string) => {
        if (url === pathname) return;
        window.history.pushState({}, "", url);
        setPathname(url);
    };

    return (
        <RouterContext.Provider value={{ pathname, push }}>
            {children}
        </RouterContext.Provider>
    );
}

export function usePathname(): string {
    const ctx = useContext(RouterContext);
    return ctx.pathname;
}

export function useRouter() {
    const ctx = useContext(RouterContext);
    return {
        push: ctx.push,
    };
}

export function Link({
    href,
    children,
    className,
    onClick,
    ...props
}: {
    href: string;
    children: React.ReactNode;
    className?: string;
    onClick?: React.MouseEventHandler<HTMLAnchorElement>;
    [key: string]: any;
}) {
    const { push } = useRouter();

    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (onClick) onClick(e);
        if (
            !e.defaultPrevented &&
            e.button === 0 &&
            !e.metaKey &&
            !e.ctrlKey &&
            !e.altKey &&
            !e.shiftKey
        ) {
            e.preventDefault();
            push(href);
        }
    };

    return (
        <a href={href} className={className} onClick={handleClick} {...props}>
            {children}
        </a>
    );
}

export default Link;
