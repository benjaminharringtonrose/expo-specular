import XCTest

@testable import SpecularCore

final class MotionControllerTests: XCTestCase {
  private func run(_ motion: MotionController, seconds: Double, fps: Double = 60) -> Int {
    (0..<Int((seconds * fps).rounded())).filter { _ in motion.advance(by: 1 / fps) }.count
  }

  func testFlatEndsExactlyFacingFront() {
    let motion = MotionController(mode: .spinning)
    _ = run(motion, seconds: 1.3)
    motion.setMode(.flat)
    XCTAssertEqual(run(motion, seconds: 4), 1, "reports the end once")
    XCTAssertEqual(motion.pose.flatness, 1)
    XCTAssertEqual(motion.pose.pitch, 0)
    XCTAssertEqual(cos(motion.pose.yaw), 1, accuracy: 1e-12)
    XCTAssertTrue(motion.isResting)
  }

  func testStartingFlatIsAlreadySettled() {
    let motion = MotionController(mode: .flat)
    XCTAssertTrue(motion.isResting)
    XCTAssertEqual(run(motion, seconds: 1), 0)
    XCTAssertEqual(motion.pose, Pose(yaw: 0, pitch: 0, flatness: 1))
  }

  func testSpinsAtTheRequestedSpeed() {
    let motion = MotionController()
    motion.spinSpeed = 3
    motion.setMode(.spinning)
    XCTAssertEqual(run(motion, seconds: 5), 1)
    let before = motion.pose.yaw
    _ = run(motion, seconds: 1)
    XCTAssertEqual(motion.pose.yaw - before, 3, accuracy: 0.02)
  }

  func testAThrowKeepsSpinningTheSameWay() {
    let motion = MotionController(mode: .spinning)
    XCTAssertTrue(motion.beginDrag())
    motion.endDrag(yawVelocity: -8, pitchVelocity: 0)
    _ = run(motion, seconds: 5)
    let before = motion.pose.yaw
    _ = run(motion, seconds: 1)
    XCTAssertLessThan(motion.pose.yaw, before)
  }

  func testDraggingHalfwayRestsOnTheBack() {
    let motion = MotionController()
    motion.reduceMotion = true
    motion.beginDrag()
    motion.drag(yaw: 2.5, pitch: 0.2)
    motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
    _ = run(motion, seconds: 3)
    XCTAssertEqual(motion.pose.yaw, .pi, accuracy: 0.001)
    XCTAssertEqual(motion.pose.pitch, 0, accuracy: 0.001)
  }

  func testManualComesToRestAtTheFrontAndLeavesDragsToTheApp() {
    let motion = MotionController(mode: .spinning)
    _ = run(motion, seconds: 1.3)
    motion.setMode(.manual)
    XCTAssertEqual(run(motion, seconds: 4), 1)
    XCTAssertTrue(motion.isResting)
    XCTAssertEqual(cos(motion.pose.yaw), 1, accuracy: 1e-12)
    XCTAssertEqual(motion.pose.pitch, 0)
    XCTAssertEqual(motion.pose.flatness, 0)
    XCTAssertFalse(motion.beginDrag())
  }

  func testDraggingIsRefusedWhenFlat() {
    let motion = MotionController(mode: .flat)
    XCTAssertFalse(motion.beginDrag())
    motion.drag(yaw: 1, pitch: 1)
    XCTAssertEqual(motion.pose.yaw, 0)
  }

  func testPitchIsLimited() {
    let motion = MotionController()
    motion.beginDrag()
    motion.drag(yaw: 0, pitch: 10)
    XCTAssertEqual(motion.pose.pitch, .pi / 4)
  }

  func testStaysExactlyWhereItIsLetGo() {
    let motion = MotionController()
    motion.staysPut = true
    _ = run(motion, seconds: 1)
    motion.beginDrag()
    motion.drag(yaw: 1.2, pitch: 1.1)
    let left = motion.pose
    XCTAssertGreaterThan(left.pitch, .pi / 4, "tilts further than when it returns")
    motion.endDrag(yawVelocity: 9, pitchVelocity: -9)
    XCTAssertTrue(motion.isResting)
    _ = run(motion, seconds: 3)
    XCTAssertEqual(motion.pose, left)
  }

  func testGoesAllTheWayAroundWhenItStays() {
    let motion = MotionController()
    motion.staysPut = true
    motion.beginDrag()
    motion.drag(yaw: 7, pitch: 7)
    motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
    _ = run(motion, seconds: 1)
    XCTAssertEqual(motion.pose, Pose(yaw: 7, pitch: 7, flatness: 0))

    // The closest upright position is one whole turn further, not back at zero.
    motion.setMode(.flat)
    _ = motion.advance(by: 0.1)
    XCTAssertEqual(motion.pose.pitch, 2 * .pi, accuracy: 7 - 2 * .pi)
    XCTAssertEqual(run(motion, seconds: 4), 1)
    XCTAssertEqual(motion.pose.pitch, 0)
    XCTAssertEqual(cos(motion.pose.yaw), 1, accuracy: 1e-12)
  }

  func testAnUpsideDownModelStillFollowsTheFinger() {
    let motion = MotionController()
    motion.staysPut = true
    motion.beginDrag()
    motion.drag(yaw: 0, pitch: .pi)
    motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
    motion.beginDrag()
    motion.drag(yaw: 0.5, pitch: 0)
    XCTAssertEqual(motion.pose.yaw, -0.5)
  }

  func testTurningStayOffReturnsWithoutAJump() {
    let motion = MotionController()
    motion.staysPut = true
    motion.beginDrag()
    motion.drag(yaw: 1, pitch: 1.5)
    motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
    motion.staysPut = false
    XCTAssertFalse(motion.isResting)
    _ = motion.advance(by: 1.0 / 60)
    XCTAssertEqual(motion.pose.pitch, 1.5, accuracy: 0.05)
    _ = run(motion, seconds: 3)
    XCTAssertLessThan(abs(motion.pose.pitch), 0.05)
  }

  func testGrabbingDuringATransitionStillReportsItsEnd() {
    let motion = MotionController(mode: .flat)
    motion.staysPut = true
    motion.setMode(.idle)
    motion.beginDrag()
    motion.drag(yaw: 1, pitch: 0)
    motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
    XCTAssertEqual(run(motion, seconds: 3), 1)
    XCTAssertEqual(motion.pose.yaw, 1)
    motion.setMode(.flat)
    XCTAssertEqual(run(motion, seconds: 4), 1)
    XCTAssertEqual(cos(motion.pose.yaw), 1, accuracy: 1e-12)
  }

  func testReduceMotionStopsSwayAndSpinButStillReports() {
    let motion = MotionController()
    motion.reduceMotion = true
    _ = run(motion, seconds: 2)
    XCTAssertEqual(motion.pose.yaw, 0)
    motion.setMode(.spinning)
    XCTAssertEqual(run(motion, seconds: 2), 1)
    XCTAssertEqual(motion.pose.yaw, 0)
  }

  func testFrameRateDoesNotChangeTheMotion() {
    func finalYaw(fps: Double) -> Double {
      let motion = MotionController()
      motion.setMode(.spinning)
      _ = run(motion, seconds: 2, fps: fps)
      return motion.pose.yaw
    }
    XCTAssertEqual(finalYaw(fps: 60), finalYaw(fps: 120), accuracy: 0.01)
  }

  func testMovesTheSameAmountInEveryFrame() {
    // 90 frames per second don't line up with the steps inside.
    for fps in [59.94, 60, 90, 120, 144] {
      let motion = MotionController(mode: .spinning)
      _ = run(motion, seconds: 5, fps: fps)
      var last = motion.pose.yaw
      for _ in 0..<200 {
        _ = motion.advance(by: 1 / fps)
        XCTAssertEqual((motion.pose.yaw - last) * fps, motion.spinSpeed, accuracy: 0.001)
        last = motion.pose.yaw
      }
    }
  }

  func testIsOnlyCalmWhileSwaying() {
    let motion = MotionController()
    _ = run(motion, seconds: 2)
    XCTAssertTrue(motion.isCalm)
    motion.beginDrag()
    XCTAssertFalse(motion.isCalm)
    motion.drag(yaw: 1, pitch: 0)
    motion.endDrag(yawVelocity: 0, pitchVelocity: 0)
    XCTAssertFalse(motion.isCalm, "still on its way back")
    _ = run(motion, seconds: 3)
    XCTAssertTrue(motion.isCalm)
    motion.setMode(.spinning)
    XCTAssertFalse(motion.isCalm)
    _ = run(motion, seconds: 3)
    XCTAssertFalse(motion.isCalm)
  }

  func testNothingJumpsWhenADragStarts() {
    let motion = MotionController()
    _ = run(motion, seconds: 1.5, fps: 90)
    let before = motion.pose
    motion.beginDrag()
    XCTAssertEqual(motion.pose, before)
  }

  // MARK: Fixtures shared with Kotlin

  private struct Fixture: Codable {
    struct Event: Codable {
      var frame: Int
      var mode: String?
      var stay: Bool?
      var begin: Bool?
      var drag: [Double]?
      var end: [Double]?
    }
    struct Sample: Codable {
      var frame: Int
      var yaw, pitch, flatness: Double
    }
    var name: String
    var frames: Int
    var events: [Event]
    var finishedAt: [Int]
    var samples: [Sample]
  }

  /// `RECORD=1 swift test` writes new numbers after a deliberate change to the motion.
  func testMatchesTheRecordedMotion() throws {
    let record = ProcessInfo.processInfo.environment["RECORD"] != nil
    let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
      .appendingPathComponent("Fixtures/motion.json").resolvingSymlinksInPath()
    var fixtures = try JSONDecoder().decode([Fixture].self, from: Data(contentsOf: url))
    XCTAssertFalse(fixtures.isEmpty)

    for index in fixtures.indices {
      let fixture = fixtures[index]
      let motion = MotionController()
      var finished = [Int]()
      var samples = [Fixture.Sample]()
      for frame in 0..<fixture.frames {
        for event in fixture.events where event.frame == frame {
          if let mode = event.mode { motion.setMode(MotionMode(rawValue: mode)!) }
          if let stay = event.stay { motion.staysPut = stay }
          if event.begin == true { motion.beginDrag() }
          if let drag = event.drag { motion.drag(yaw: drag[0], pitch: drag[1]) }
          if let end = event.end { motion.endDrag(yawVelocity: end[0], pitchVelocity: end[1]) }
        }
        if motion.advance(by: 1.0 / 60) { finished.append(frame) }
        if frame % 10 == 9 {
          let pose = motion.pose
          samples.append(
            .init(frame: frame, yaw: pose.yaw, pitch: pose.pitch, flatness: pose.flatness))
        }
      }
      if record {
        fixtures[index].finishedAt = finished
        fixtures[index].samples = samples
        continue
      }
      XCTAssertEqual(finished, fixture.finishedAt, fixture.name)
      XCTAssertEqual(samples.count, fixture.samples.count, fixture.name)
      for (actual, expected) in zip(samples, fixture.samples) {
        let place = "\(fixture.name), frame \(expected.frame)"
        XCTAssertEqual(actual.yaw, expected.yaw, accuracy: 1e-9, place)
        XCTAssertEqual(actual.pitch, expected.pitch, accuracy: 1e-9, place)
        XCTAssertEqual(actual.flatness, expected.flatness, accuracy: 1e-9, place)
      }
    }
    if record {
      let encoder = JSONEncoder()
      encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
      try (encoder.encode(fixtures) + Data("\n".utf8)).write(to: url)
    }
  }
}
