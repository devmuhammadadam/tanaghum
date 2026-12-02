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
- `localeDetection`: `true`
- `localeCookie`: `false`

Visiting `/` uses locale detection to direct the visitor to the appropriate supported locale, falling back to English when necessary.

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

The current implementation uses browser language detection to determine the initial locale.

A locale preference synchronization component listens for browser language changes and updates the application locale when applicable.

The implementation must respect the active locale in the URL and avoid overriding an explicitly selected locale unexpectedly.

Browser `languagechange` events are not guaranteed to behave identically across all browsers. Therefore, URL-based locale routing remains the reliable source for the currently displayed language.

A manual language selector is planned for the application interface. Once implemented, an explicit user selection must take precedence over automatic browser detection.

## 2. Theming System

Tanaghum supports three theme modes:

- Light
- Dark
- System

The theme implementation uses `@teispace/next-themes`.

### 2.1 Theme Provider

Theme configuration is integrated through the application providers in:

```text
src/components/providers.tsx
```

The current provider configuration supports:

- `attribute="class"`: Applies the active theme through a CSS class.
- `defaultTheme="system"`: Uses the operating system or browser color preference by default.
- `storage="local"`: Persists the selected theme locally.
- `enableSystem`: Enables system theme detection.
- `followSystem`: Allows the theme to follow system preference.
- `disableTransitionOnChange`: Prevents unwanted transitions while changing themes.

The provider is integrated into the localized application layout.

### 2.2 Theme Behavior

The intended behavior is:

| Mode   | Behavior                                          |
| ------ | ------------------------------------------------- |
| Light  | Always use the light theme                        |
| Dark   | Always use the dark theme                         |
| System | Follow the operating system or browser preference |

The initial theme follows the system preference.

The theme provider supports local persistence and system detection. A manual theme selector in the application interface is deferred to the UI implementation stage.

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
- [x] Automatic browser locale detection.
- [x] Dynamic document language and direction attributes.
- [x] Arabic RTL and English LTR support.
- [x] Separate English and Arabic message dictionaries.
- [x] Locale-aware navigation utilities.
- [x] Request-level translation configuration.
- [x] Browser locale preference synchronization.
- [x] Theme provider integration.
- [x] Light, Dark, and System theme support.
- [x] System theme detection.
- [x] Local theme persistence support.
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
- System mode follows the operating system or browser preference.
- Theme persistence works across page reloads.
- RTL layouts do not introduce horizontal overflow or broken alignment.
- Locale and theme initialization do not introduce avoidable hydration errors.

**Implementation status:** The internationalization and theming foundation is implemented. Manual user-facing language and theme controls, along with feature-specific RTL/LTR verification, remain part of subsequent UI development.
