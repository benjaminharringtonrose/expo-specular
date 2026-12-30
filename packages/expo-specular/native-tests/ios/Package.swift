// swift-tools-version: 5.9
import PackageDescription

// Runs the tests of ios/Core on a Mac, without a simulator. Not part of the published package.
let package = Package(
  name: "SpecularCore",
  platforms: [.macOS(.v13)],
  targets: [
    .target(name: "SpecularCore"),
    .testTarget(
      name: "SpecularCoreTests", dependencies: ["SpecularCore"], resources: [.copy("Fixtures")]),
  ]
)
