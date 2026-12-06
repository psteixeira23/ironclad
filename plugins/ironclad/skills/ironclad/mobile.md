# Mobile and native applications

Use this for iOS, Android, and other native or cross-platform mobile work. Follow the platform's current APIs and the repository's existing state-management and navigation patterns; do not apply web assumptions to native lifecycle behavior.

- Request only the device permissions and data the feature needs. Explain denied, revoked, and restricted permission states in the UI and code paths.
- Treat local storage, backups, notifications, deep links, and app-switcher snapshots as data exposure surfaces. Keep secrets out of preferences, logs, and crash reports.
- Handle process suspension, cancellation, background execution limits, offline state, retries, and sync conflicts explicitly. A screen disappearing does not mean its asynchronous work completed.
- Keep UI state and domain behavior testable without a simulator where practical. Use platform tests for lifecycle, permissions, accessibility, and device-only behavior that unit tests cannot prove.
- Check dynamic text size, screen readers, keyboard or switch navigation, contrast, localization, and reduced-motion settings using native accessibility APIs.
- Test on the project's supported OS range and device classes. Do not raise the minimum OS version or add a framework without an approved compatibility reason.

Load `frontend.md` for rendering and interaction, `security.md` for trust boundaries, `lgpd.md` for personal data, and `testing.md` for behavior changes.
