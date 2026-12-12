# 03. Internationalization (i18n) & Theming — Tanaghum (تناغم)

> **Status:** Approved
> **Supported Locales:** English (`en`), Arabic (`ar`)
> **Internationalization:** `next-intl`
> **Theme Management:** `@teispace/next-themes`

## 1. Bilingual & Bi-Directional Support

Tanaghum supports English and Arabic as first-class application languages, including automatic layout direction switching.

The application must provide a consistent experience in both languages across navigation, content, forms, validation messages, notifications, and application interfaces.

### 1.1 Supported Locales

| Locale | Language | Direction | Status    |
| ------ | -------- | --------- | --------- |
| `en`   | English  | LTR       | Supported |
| `ar`   | Arabic   | RTL       | Supported |

English (`en`) is the default locale.

### 1.2 URL Routing

All localized application pages live under:

```text
src/app/[locale]/
```

The application uses `next-intl` for locale-aware routing.

The routing configuration is defined in:

```text
src/i18n/routing.ts
```

Current routing configuration:

- `locales`: `["en", "ar"]`
- `defaultLocale`: `"en"`
- `localeDetection`: `false`
- `localeCookie`: `{ maxAge: 60 * 60 * 24 * 365 }` (one year)

English is the configured default locale. Automatic browser locale detection is disabled; do not describe `/` as selecting a locale from the browser language.

Localized URLs follow this structure:

```text
/en
/ar
/en/...
/ar/...
```

### 1.3 Direction Injection

The document direction is determined by the active locale in:

```text
src/app/[locale]/layout.tsx
```

The layout must set the correct `lang` and `dir` attributes:

```tsx
const dir = locale === "ar" ? "rtl" : "ltr";

return (
  <html lang={locale} dir={dir} suppressHydrationWarning>
    ...
  </html>
);
```

This ensures that the document direction is correct before rendering the localized application interface.

### 1.4 Translation Messages

Translation messages are maintained separately for each supported locale:

```text
messages/
  en.json
  ar.json
```

The application uses `next-intl` to provide localized messages to its components.

Requirements:

- Both locale files must maintain equivalent translation keys.
- User-facing text must use translation messages instead of hardcoded strings wherever localization is required.
- Translation keys should be organized by feature or interface area.
- Missing translations must be identified during development and testing.
- Technical identifiers, database enum values, and internal application values must remain independent of translated display labels.

### 1.5 Internationalization Architecture

The i18n configuration is organized as follows:

```text
src/
  i18n/
    routing.ts
    navigation.ts
    request.ts
  proxy.ts

messages/
  en.json
  ar.json
```

Responsibilities:

- `routing.ts`: Defines supported locales, default locale, and routing behavior.
- `navigation.ts`: Provides locale-aware navigation utilities.
- `request.ts`: Configures locale and translation message resolution for requests.
- `proxy.ts`: Handles locale-aware request routing and detection.
- `messages/`: Contains the translation dictionaries.

### 1.6 Locale Preference Detection

The routing configuration explicitly sets `localeDetection: false`. The active locale is determined by the localized route. A locale cookie is configured with a one-year maximum age. Do not claim browser language auto-detection or browser `languagechange` synchronization based on the inspected configuration.

## 2. Theming System

The inspected provider configuration sets Light as the default theme. The code shown does not explicitly enable System mode; document Light and Dark as the available visual themes, and treat System mode as unconfirmed until the selector/provider behavior is inspected.

The theme implementation uses `@teispace/next-themes`.

### 2.1 Theme Provider

Theme configuration is integrated through the application providers in:

```text
src/components/providers.tsx
```

The current provider configuration supports:

- `attribute="class"`: Applies the active theme through a CSS class.
- `defaultTheme="light"`: Sets Light as the default theme.
- `storage="hybrid"`: Uses the provider package's hybrid storage behavior.
- `enableColorScheme`: Enables the corresponding browser color-scheme behavior.
- `disableTransitionOnChange`: Disables transitions while changing themes.

The inspected provider does not include explicit `enableSystem` or `followSystem` props.
- `disableTransitionOnChange`: Prevents unwanted transitions while changing themes.

The provider is integrated into the localized application layout.

### 2.2 Theme Behavior

The intended behavior is:

| Mode   | Behavior                                          |
| ------ | ------------------------------------------------- |
| Light  | Always use the light theme                        |
| Dark   | Always use the dark theme                         |
| System | Not confirmed by the inspected provider configuration |

The configured default theme is Light.

The provider uses `storage="hybrid"`. The exact persistence semantics must be confirmed against the installed provider package; System detection is not confirmed.

When the manual selector is implemented:

- Explicit user selection must override the system preference.
- The selected theme must persist between visits.
- Returning to System mode must restore automatic system preference detection.

### 2.3 Theme Styling

Theme styles are defined through the application's global stylesheet:

```text
src/app/globals.css
```

The application uses theme-aware CSS variables and semantic design tokens.

Requirements:

- Components should use semantic theme variables rather than hardcoded colors wherever practical.
- Both light and dark themes must maintain readable text and sufficient contrast.
- Backgrounds, borders, cards, inputs, menus, and interactive states must support both themes.
- Theme changes must not introduce hydration errors or visual inconsistencies.

## 3. RTL & LTR Design Requirements

Internationalization is not limited to translating text. All application interfaces must work correctly in both layout directions.

### 3.1 Layout Direction

- English interfaces use LTR.
- Arabic interfaces use RTL.
- The direction must be inherited from the document where appropriate.
- Components must not assume a fixed left-to-right layout.

### 3.2 RTL-Safe Styling

Prefer CSS logical properties over physical directional properties.

Examples:

| Prefer                 | Avoid when possible |
| ---------------------- | ------------------- |
| `margin-inline-start`  | `margin-left`       |
| `margin-inline-end`    | `margin-right`      |
| `padding-inline-start` | `padding-left`      |
| `padding-inline-end`   | `padding-right`     |
| `inset-inline-start`   | `left`              |
| `inset-inline-end`     | `right`             |
| `text-align: start`    | `text-align: left`  |

Additional requirements:

- Navigation and sidebars must adapt to the active direction.
- Icons and directional controls must be reviewed in both layouts.
- Form labels, inputs, and validation messages must align correctly.
- Kanban columns and task controls must remain usable in RTL.
- Directional animations and transitions must not assume LTR.
- Numbers, dates, email addresses, and other direction-sensitive content must be displayed appropriately.

## 4. Hydration and Rendering Considerations

Locale and theme initialization must avoid unnecessary hydration mismatches.

Requirements:

- The localized layout must provide the correct `lang` and `dir` attributes.
- Theme initialization must be handled by the theme provider.
- `suppressHydrationWarning` should be applied only where required for expected server/client differences.
- Client components must not independently override the active locale or theme during initialization.
- Theme and locale changes must not cause avoidable full-page reloads.

## 5. Implementation Status

The following foundation has been implemented:

- [x] English and Arabic locale configuration.
- [x] Locale-aware URL routing using `next-intl`.
- [x] English default locale.
- [x] Browser locale detection explicitly disabled in routing configuration.
- [x] Dynamic document language and direction attributes.
- [x] Arabic RTL and English LTR support.
- [x] Separate English and Arabic message dictionaries.
- [x] Locale-aware navigation utilities.
- [x] Request-level translation configuration.
- [ ] Browser locale preference synchronization (not evidenced by the inspected routing/request files).
- [x] Theme provider integration with Light as the configured default.
- [ ] System theme support (not confirmed).
- [ ] System theme detection (not confirmed).
- [x] Provider configured with `storage="hybrid"`; exact persistence behavior should be confirmed against the installed provider documentation/runtime.
- [x] Global theme-aware styling foundation.

### Deferred to UI Implementation

The following interface-level functionality is not part of the completed foundation:

- [ ] Manual language selector in the application interface.
- [ ] Manual Light/Dark/System theme selector.
- [ ] User-facing language and appearance settings.
- [ ] Full RTL/LTR review of all feature interfaces as they are implemented.

These items must be implemented and tested during the relevant UI and feature development stages.

## 6. Quality and Verification Requirements

The implementation must satisfy the following checks:

- Both `/en` and `/ar` routes load correctly.
- Visiting `/` resolves to a supported locale.
- The document `lang` and `dir` attributes match the active locale.
- Translation messages are available for both locales.
- Switching between localized routes preserves the correct direction.
- Light and Dark themes render correctly.
- If System mode is implemented, verify that it follows the operating system or browser preference.
- Theme persistence works across page reloads.
- RTL layouts do not introduce horizontal overflow or broken alignment.
- Locale and theme initialization do not introduce avoidable hydration errors.

**Implementation status:** Repository evidence confirms English/Arabic routing, English default locale, disabled browser locale detection, one-year locale cookie, request-level message loading with fallback to the default locale, and a theme provider configured with Light default and hybrid storage. System mode and browser locale synchronization are not confirmed by the inspected files. Manual user-facing language and theme controls, along with feature-specific RTL/LTR verification, remain part of subsequent UI development.

## 7. Repository Evidence Snapshot (12 December 2026)

Verified from the supplied source excerpts:

- `src/i18n/routing.ts` declares `locales: ["en", "ar"]`, `defaultLocale: "en"`, `localeDetection: false`, and a locale cookie with a one-year `maxAge`.
- `src/i18n/request.ts` validates the requested locale with `hasLocale`, falls back to `routing.defaultLocale`, and loads `messages/${locale}.json`.
- `src/components/providers.tsx` configures `attribute="class"`, `defaultTheme="light"`, `storage="hybrid"`, `enableColorScheme`, and `disableTransitionOnChange`.
- The inspected provider does not explicitly set `enableSystem` or `followSystem`. Do not claim System mode is supported without further evidence.

