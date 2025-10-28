// C:/Users/Crave/Desktop/cipherstudio/app/SandPackCSS.tsx
"use client";

import { getSandpackCssText } from "@codesandbox/sandpack-react";
import { useServerInsertedHTML } from "next/navigation";

/**
 * Injects Sandpack's CSS-in-JS styles into the Next.js document head
 * during server-side rendering (SSR) to prevent unstyled flash of content.
 */
export const SandPackCSS = () => {
    useServerInsertedHTML(() => {
        // This function runs once on the server to get the generated CSS text.
        const cssText = getSandpackCssText();
        return (
            <style
                id="sandpack"
                key="sandpack-css"
                dangerouslySetInnerHTML={{ __html: cssText }}
            />
        );
    });
    return null;
};