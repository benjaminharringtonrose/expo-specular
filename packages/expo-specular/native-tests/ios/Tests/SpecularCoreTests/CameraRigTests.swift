import XCTest

@testable import SpecularCore

final class CameraRigTests: XCTestCase {
  /// How tall something is on screen, as a fraction of the view, at a distance from the camera.
  private func shown(_ height: Double, at distance: Double, _ rig: CameraRig) -> Double {
    height / (2 * distance * tan(rig.verticalFieldOfViewDegrees * .pi / 360))
  }

  private func rig(aspect: Double = 1, fill: Double = 0.8, flatness: Double = 0) -> CameraRig {
    CameraRig(width: 1.6, height: 1, depth: 0.02, aspect: aspect, fill: fill, flatness: flatness)
  }

  func testWidthFillsATallView() {
    let rig = rig(aspect: 0.5)
    XCTAssertEqual(shown(1.6, at: rig.distance, rig) / 0.5, 0.8, accuracy: 1e-9)
  }

  func testHeightFillsAWideView() {
    let rig = rig(aspect: 4)
    XCTAssertEqual(shown(1, at: rig.distance, rig), 0.8, accuracy: 1e-9)
  }

  func testFlatteningKeepsTheSizeAndRemovesPerspective() {
    let round = rig()
    let flat = rig(flatness: 1)
    XCTAssertEqual(
      shown(1, at: round.distance, round), shown(1, at: flat.distance, flat), accuracy: 1e-9)
    let nearSide = shown(1, at: flat.distance - 0.8, flat)
    let farSide = shown(1, at: flat.distance + 0.8, flat)
    XCTAssertEqual(nearSide / farSide, 1, accuracy: 0.02)
  }

  func testTheWholeModelIsBetweenNearAndFar() {
    for flatness in [0, 0.5, 1] {
      let rig = rig(fill: 1, flatness: flatness)
      XCTAssertGreaterThan(rig.near, 0)
      XCTAssertLessThan(rig.near, rig.distance - 0.95)
      XCTAssertGreaterThan(rig.far, rig.distance + 0.95)
    }
  }

  func testMakesRoomForABiggerOrMovedModel() {
    let far = CameraRig(
      width: 1, height: 1, depth: 1, aspect: 1, fill: 0.8, flatness: 0, scale: 3, shift: 0.5)
    XCTAssertEqual(far.viewHeight, 1.25, accuracy: 1e-9)
    XCTAssertGreaterThan(far.far, far.distance + 3 * 0.86 + 0.5 * 1.25)
    XCTAssertGreaterThan(far.near, 0)
  }

  func testSurvivesAnEmptyModelAndView() {
    let rig = CameraRig(width: 0, height: 0, depth: 0, aspect: 0, fill: 0, flatness: 0)
    XCTAssertTrue(rig.distance.isFinite && rig.distance > 0)
    XCTAssertLessThan(rig.near, rig.far)
  }
}
