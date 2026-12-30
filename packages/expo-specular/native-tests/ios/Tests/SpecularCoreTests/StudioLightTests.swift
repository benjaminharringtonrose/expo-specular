import XCTest

@testable import SpecularCore

final class StudioLightTests: XCTestCase {
  func testPixelsAreCompleteAndBright() {
    let pixels = StudioLight.pixels()
    XCTAssertEqual(pixels.count, StudioLight.width * StudioLight.height)
    XCTAssertTrue(pixels.allSatisfy { $0.isFinite && $0 > 0 })
    XCTAssertGreaterThan(pixels.max()!, 4)
  }

  func testTheBoxBehindTheModelWrapsAround() {
    XCTAssertEqual(
      StudioLight.brightness(azimuth: 179, elevation: 25),
      StudioLight.brightness(azimuth: -179, elevation: 25), accuracy: 1e-9)
    XCTAssertGreaterThan(StudioLight.brightness(azimuth: 180, elevation: 25), 3)
  }
}
