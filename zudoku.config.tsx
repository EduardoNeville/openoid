import type { ZudokuConfig } from "zudoku";
import { blogPlugin } from "zudoku/plugins/blog";

// The ledger theme (docs/design/15-visual-system.md): cool neutral surfaces,
// ultramarine as the only chroma, 1 px rules, system fonts, no webfonts.
// Zudoku's own chrome takes the shadcn token names in `theme.light/dark`; the
// ledger tokens are scoped to prose so --accent stays the chrome's hover
// surface outside it.
const ledgerCss = `
.prose, .typography {
  --page: #f8f9fa; --raised: #ffffff; --subtle: #eef1f3;
  --line: #e1e5e9; --line-strong: #b6bec8;
  --ink: #0f1317; --ink-muted: #59626d;
  --accent: #1e3f9e; --accent-hover: #152e78;
  --good: #157347; --warn: #8a5a00; --bad: #b3261e;
  --t1: 12px; --t2: 13px; --t3: 16px; --t4: 20px; --t5: 28px; --t6: 36px;
  --s1: 4px; --s2: 8px; --s3: 12px; --s4: 16px; --s5: 24px; --s6: 32px; --s7: 48px; --s8: 64px;
  --r1: 4px; --r2: 8px;
  --tw-prose-body: var(--ink);
  --tw-prose-headings: var(--ink);
  --tw-prose-lead: var(--ink-muted);
  --tw-prose-links: var(--accent);
  --tw-prose-bold: var(--ink);
  --tw-prose-counters: var(--ink-muted);
  --tw-prose-bullets: var(--line-strong);
  --tw-prose-hr: var(--line);
  --tw-prose-quotes: var(--ink);
  --tw-prose-quote-borders: var(--line);
  --tw-prose-captions: var(--ink-muted);
  --tw-prose-code: var(--ink);
  --tw-prose-th-borders: var(--line-strong);
  --tw-prose-td-borders: var(--line);
}
.dark .prose, .dark .typography {
  --page: #0b0d0f; --raised: #121518; --subtle: #171b1f;
  --line: #22272c; --line-strong: #363d45;
  --ink: #e9ecef; --ink-muted: #9aa4af;
  --accent: #8ba4ff; --accent-hover: #a8baff;
  --good: #56c98f; --warn: #e0b358; --bad: #f27d76;
}
.prose, .typography { overflow-wrap: break-word; }
.prose a, .typography a { color: var(--accent); text-decoration: none; }
.prose a:hover, .typography a:hover { color: var(--accent-hover); text-decoration: underline; text-underline-offset: 2px; }
.prose h1, .typography h1 { font-size: var(--t6); line-height: 1.11; letter-spacing: -.022em; font-weight: 600; }
.prose h2, .typography h2 { font-size: var(--t4); line-height: 26px; letter-spacing: -.01em; font-weight: 600; }
.prose h3, .typography h3 { font-size: var(--t3); line-height: 1.3; font-weight: 600; }
.prose :not(pre) > code, .typography :not(pre) > code {
  background: var(--subtle); border-radius: var(--r1); padding: 2px 6px; font-size: var(--t2); font-weight: 400;
}
.prose :not(pre) > code::before, .prose :not(pre) > code::after,
.typography :not(pre) > code::before, .typography :not(pre) > code::after { content: none; }
.prose pre, .typography pre {
  background: var(--subtle); border: 1px solid var(--line); border-radius: var(--r2);
  color: var(--ink); overflow-x: auto; max-width: 100%;
}
.prose table, .typography table { display: block; max-width: 100%; overflow-x: auto; font-size: var(--t2); }
.prose th, .typography th { color: var(--ink-muted); font-weight: 500; }
@media (max-width: 639px) {
  .prose h1, .typography h1 { font-size: var(--t5); line-height: 34px; }
}
`;

const config: ZudokuConfig = {
  site: { title: "Openoid Docs" },
  metadata: {
    title: "%s - Openoid Docs",
    defaultTitle: "Openoid Docs",
    description:
      "Documentation for the Openoid MCP marketplace: quickstart, REST API, MCP server, publishing and self-hosting.",
    favicon: "/icon.svg",
  },
  docs: {
    files: "/pages/**/*.{md,mdx}",
    publishMarkdown: true,
    llms: {
      llmsTxt: true,
      llmsTxtFull: true,
      title: "Openoid Docs",
      description:
        "Documentation for the Openoid MCP marketplace: quickstart, REST API, MCP server, publishing and self-hosting.",
    },
  },
  apis: {
    type: "file",
    input: "./openapi.json",
    path: "/docs/api-reference",
  },
  search: { type: "pagefind" },
  plugins: [
    blogPlugin({ files: "/blog/**/*.{md,mdx}", path: "/blog" }),
    blogPlugin({
      files: "/changelog/**/*.{md,mdx}",
      path: "/changelog",
      title: "Changelog",
      sidebar: false,
    }),
  ],
  navigation: [
    {
      type: "category",
      label: "Docs",
      link: { type: "link", to: "/docs" },
      items: [
        "docs/quickstart.md",
        "docs/api.md",
        "docs/mcp.md",
        "docs/publishing.md",
        "docs/self-hosting.md",
      ],
    },
    { type: "link", to: "/blog", label: "Blog" },
    { type: "link", to: "/changelog", label: "Changelog" },
    { type: "link", to: "/docs/api-reference", label: "API Reference" },
  ],
  theme: {
    light: {
      background: "#f8f9fa",
      foreground: "#0f1317",
      card: "#ffffff",
      cardForeground: "#0f1317",
      popover: "#ffffff",
      popoverForeground: "#0f1317",
      primary: "#1e3f9e",
      primaryForeground: "#f8f9fa",
      secondary: "#eef1f3",
      secondaryForeground: "#0f1317",
      muted: "#eef1f3",
      mutedForeground: "#59626d",
      accent: "#eef1f3",
      accentForeground: "#0f1317",
      destructive: "#b3261e",
      destructiveForeground: "#f8f9fa",
      border: "#e1e5e9",
      input: "#b6bec8",
      ring: "#1e3f9e",
      radius: "0.5rem",
    },
    dark: {
      background: "#0b0d0f",
      foreground: "#e9ecef",
      card: "#121518",
      cardForeground: "#e9ecef",
      popover: "#121518",
      popoverForeground: "#e9ecef",
      primary: "#8ba4ff",
      primaryForeground: "#0b0d0f",
      secondary: "#171b1f",
      secondaryForeground: "#e9ecef",
      muted: "#171b1f",
      mutedForeground: "#9aa4af",
      accent: "#171b1f",
      accentForeground: "#e9ecef",
      destructive: "#f27d76",
      destructiveForeground: "#0b0d0f",
      border: "#22272c",
      input: "#363d45",
      ring: "#8ba4ff",
      radius: "0.5rem",
    },
    // The font schema takes a Google Font name or { url, fontFamily }; an empty
    // url disables the webfont import and keeps the system stacks.
    fonts: {
      sans: {
        url: "",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      },
      mono: {
        url: "",
        fontFamily:
          'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
      },
    },
    customCss: ledgerCss,
  },
  canonicalUrlOrigin: "https://openoid.eduardoneville.com",
  sitemap: { siteUrl: "https://openoid.eduardoneville.com" },
};

export default config;
