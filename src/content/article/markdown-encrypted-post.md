---
title: "Password protection and post encryption"
description: "The encrypt container, its build-time blob format, the password prompt, and the hint line rendered above the input."
pubDate: 2026-08-20
tags:
  - Markdown
  - Encryption
  - Security
  - Content
  - Tooling
  - Authoring
draft: true
sticky: 0
waline: true
---

## Password protected article

Congratulations! You have successfully unlocked this encrypted post. The browser decrypted this pre-compiled content locally using the **Web Crypto API (AES-256-GCM + PBKDF2)**.

---

## 1. Security architecture and core features

The reference project's post encryption system shares a unified security foundation with protected albums, providing enterprise-grade security for static publishing:

1. **Zero plaintext in the static HTML build**
   During the Astro SSG build pipeline, post Markdown is compiled to HTML and immediately encrypted with AES-256-GCM before pages are emitted. The published static HTML contains **zero plaintext** of the protected body or outline.

2. **Authenticated encryption with AAD scope binding**
   - Key derivation follows OWASP recommendations with **310,000 PBKDF2 iterations** (SHA-256) and a cryptographically random 16-byte salt;
   - Every encryption payload generates an independent 12-byte random IV;
   - An **Additional Authenticated Data (AAD)** binding `shirone-protected-content:1:post:${slug}` guarantees that ciphertexts cannot be replayed across different posts or albums. This site binds the content-relative slug as AAD for the same reason.

3. **Session persistence and zero disk password storage**
   - Decrypted content is cached in ephemeral browser session storage with a 30-minute expiration; this site keeps the unlocked password in session storage for the life of the browser session instead, and re-derives the key on the next load;
   - Plaintext passwords are never written to disk or storage;
   - Decrypted states persist seamlessly across Swup client-side navigations and page reloads in the same session.

4. **Full-site leakage prevention**
   - **Search indexing**: static pages contain no plaintext, preventing search engines and Pagefind from indexing private content;
   - **RSS feed**: protected articles emit localized placeholders in feeds, preventing RSS aggregators from pulling sensitive text;
   - **Card summaries and word counts**: when `hideHomeContent: true` is configured, descriptions and word counts are masked on index and archive cards;
   - **Table of contents (TOC)**: heading hierarchies remain hidden until unlock, and are dynamically rebuilt and synchronized with the design tokens upon decryption.

> [!NOTE]
> The default unlock password for the reference demo post is `shirone-secret`.

### How the container is written

On this site the protected region is a container directive. The text in square brackets is the hint shown under the password field; the body between the fences is the Markdown that gets encrypted at build time.

```markdown
:::encrypted[My birthday]
The body to protect. It may contain any Markdown this site renders.
:::
```

The older attribute form carries the password explicitly instead of reading it from the environment:

```markdown
:::encrypted{password="a build-time password" hint="My birthday"}
The body to protect.
:::
```

Neither form appears live in this port. The remark plugin throws at build time when a container has no password and `ENCRYPTION_PASSWORD` is unset, and the rehype plugin throws as well rather than shipping plaintext beside the password. A build that lacks the secret fails; it does not degrade.

### The build-time blob

The encrypted block is emitted as a `div` carrying a base64 payload in `data-encrypted`, plus `data-slug` and `data-version`. The payload is `salt(16) | iv(12) | tag(16) | ciphertext`, written by build-time Node crypto: SHA-256 key derivation at 310,000 iterations produces a 256-bit key from the password and salt, AES-256-GCM encrypts the rendered HTML, and the post slug is bound as AAD. `data-version` selects the parameter set on the client: `2` for current content, `1` for the legacy 100,000-iteration format that still decrypts.

The build password never reaches the artifact. It exists at build time in the environment or in the directive, and nowhere else; the client derives the same key from what the reader types.

### The password prompt and the hint line

The block renders as a gate card with a badge, a title, a description, and a button that opens a native `<dialog>`. The dialog holds a password field, a submit button, an error line with `role="alert"`, and a close button. On submit the client derives the key, decrypts, and swaps the gate for the decrypted content; on failure it keeps the dialog open and reports the error in place. The decrypted content is cached in session storage as the unlocked password and re-derived on the next page load, so a reader does not retype it per navigation.

The hint line comes from the container label. It renders in the gate card and again inside the dialog, above the password field, prefixed by the localized word for "hint". An empty label omits the line entirely.

## 2. Interactive rich content demonstration

After decryption the page coordinates with runtime helpers to mount syntax highlighting, code collapse, interactive Mermaid diagrams, LaTeX formulas, and image lightboxes. The sections below keep the source's examples.

### 2.1 Code blocks and syntax highlighting

The code block tests syntax highlighting, copy actions, and line decorations:

```typescript
import { decryptProtectedContent, type ProtectedPayload } from "@/utils/password-protection";

/**
 * Client-side post decryption example
 */
async function unlockArticle(payload: ProtectedPayload, password: string): Promise<string> {
    const scope = payload.scope;
    console.log(`[Shirone] Decrypting scope: ${scope}`);

    // Execute AES-256-GCM decryption with AAD verification
    const decryptedHtml = await decryptProtectedContent(payload, password, scope);
    console.log("[Shirone] Decryption successful, length:", decryptedHtml.length);
    return decryptedHtml;
}
```

```bash
# Verify build and type checking
npx.cmd astro check
pnpm.cmd type-check
pnpm.cmd test
```

### 2.2 Mermaid architecture diagram

The flowchart below is rendered by Mermaid, and in a live encrypted block it would be bound again after decryption:

```mermaid
flowchart TD
    subgraph build["Build Pipeline"]
        A[Markdown Source] --> B[Astro Pipeline]
        B --> C[Render HTML]
        C --> D[encryptProtectedContent]
        D --> E[ProtectedPayload]
        E --> F[Static HTML with ProtectedPost]
    end

    subgraph runtime["Client Runtime"]
        G[Reader Visits Page] --> H{Valid Session?}
        H -->|Yes| K[Render Decrypted HTML]
        H -->|No| I[Display PasswordGate]
        I --> J[User Submits Password]
        J --> L[Web Crypto AES-GCM Decrypt]
        L -->|Incorrect| M[Show Error Feedback]
        L -->|Success| N[Store Session Record]
        N --> K
        K --> O[Trigger post-decryption Coordinator]
        O --> P[Initialize Copy, Mermaid, KaTeX, and TOC]
    end
```

The diagram renders when the article's frontmatter enables it with `features: ["mermaid"]`; the renderer is fetched on demand, and only on pages that actually contain a diagram.

### 2.3 LaTeX mathematical formulas

The source carries four formulas. Euler's identity and the Gaussian integral are inline; the normal density and the GCM authentication expression are display blocks. Math is opt-in per article here through `features: ["katex"]` or `features: ["mathjax"]`, and this port enables neither, so all four stay as literal source inside `text` blocks.

Inline formula, Euler's identity:

```text
e^{i\pi} + 1 = 0
```

Inline formula, Gaussian integral:

```text
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
```

Display mathematical formulas with horizontal scroll containers:

```text
f(x) = \frac{1}{\sigma \sqrt{2\pi}} \exp\left( -\frac{(x - \mu)^2}{2\sigma^2} \right)
```

```text
\mathcal{L}_{\text{AES-GCM}} = \text{GHASH}_H(A \parallel C \parallel L) \oplus \text{AES}_K(J_0)
```

### 2.4 Admonitions

:::note[Architecture Note]
This encryption system adheres to atomic design principles and minimal patch conventions without compromising SSR stability.
:::

:::tip[Theme Integration]
After unlocking, try switching between light and dark modes or changing the primary hue; decrypted components adapt dynamically to active design tokens.
:::

:::important[Security Scope]
Static client-side encryption is designed to prevent unauthorized browsing and automated indexing. For mission-critical commercial secrets, server-side authentication is recommended.
:::

:::warning[Password Recovery]
Static encryption has no centralized server database. If a password is forgotten, the encrypted content cannot be recovered.
:::

### 2.5 GitHub repository card

The source shows a repository card directive, keyed by `owner/repo`. This site fetches that card during the build, so the port keeps only the syntax, inside a fence:

```markdown
:::github[withastro/astro]
:::
```

## 3. Configuration reference

The table below describes the reference project's frontmatter fields. This site's content schema has none of these keys; the protected region is declared inline by the container, and the password comes from the build environment.

| Parameter | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `encrypted` | `boolean` | No | `false` | Explicitly marks the post as encrypted. Implicitly `true` if `password` is set. |
| `password` | `string` | Yes | None | Plaintext password used to encrypt at build time and unlock at runtime. |
| `passwordHint` | `string` | No | `""` | Optional hint displayed under the password input field. |
| `hideHomeContent` | `boolean` | No | `true` | Hides post description and word count metrics in index cards, archive, and RSS feeds. |

Two of those fields map onto this site's implementation. `password` becomes `ENCRYPTION_PASSWORD` in the build environment, shared by every encrypted container in the build, and `passwordHint` becomes the container label. The other two have no equivalent: the gate card replaces the frontmatter flag, and card metadata is not masked, so an encrypted article's description and word count stay visible on index and archive pages.

## 4. Summary

This demo verifies the entire encryption lifecycle: zero plaintext in static output, robust cryptographic verification, session persistence across navigation and page reloads, and dynamic runtime rehydration.
