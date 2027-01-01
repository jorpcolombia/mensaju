# iOS app (Swift, SwiftUI)

The native iPhone app, for customers and for teams, on the same API as the web and Android. How it is built,
tested and published, and what it doesn't do yet, is in [CLAUDE.md](CLAUDE.md).

On a Mac with Xcode 26:

```bash
brew install xcodegen
cd apps/ios && xcodegen generate && open Mensaju.xcodeproj
```

Without a Mac, GitHub Actions builds it and runs its tests on a simulator (`.github/workflows/ios.yml`).
