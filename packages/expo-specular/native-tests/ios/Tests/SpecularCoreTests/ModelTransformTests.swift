import XCTest

@testable import SpecularCore

final class ModelTransformTests: XCTestCase {
  /// Where a point ends up. +Y is up and +Z is towards the viewer.
  private func move(_ point: [Double], _ steps: [[String: Any]]) throws -> [Double] {
    let m = try ModelTransform(steps).columns
    return (0..<3).map {
      m[$0] * point[0] + m[$0 + 4] * point[1] + m[$0 + 8] * point[2] + m[$0 + 12]
    }
  }

  private func check(_ actual: [Double], _ expected: [Double], line: UInt = #line) {
    for (a, b) in zip(actual, expected) { XCTAssertEqual(a, b, accuracy: 1e-12, line: line) }
  }

  func testTurnsTheSameWayAsReactNative() throws {
    let (top, right) = ([0.0, 1, 0], [1.0, 0, 0])
    check(try move(top, [["rotateX": "90deg"]]), [0, 0, -1])  // The top goes away.
    check(try move(right, [["rotateY": "90deg"]]), [0, 0, -1])  // The right side goes away.
    check(try move(top, [["rotateZ": "90deg"]]), [1, 0, 0])  // Clockwise.
    check(try move([0, 0, 0], [["translateY": 10]]), [0, -10, 0])  // Down.
  }

  func testTheLastStepAppliesFirst() throws {
    check(try move([0, 0, 0], [["scale": 2], ["translateX": 10]]), [20, 0, 0])
    check(try move([0, 0, 0], [["translateX": 10], ["scale": 2]]), [10, 0, 0])
  }

  func testOnlyDistancesChangeUnits() throws {
    let transform = try ModelTransform([["translateX": 30], ["translateZ": 40], ["scale": 3]])
    XCTAssertEqual(transform.distance, 50)
    XCTAssertEqual(transform.scale, 3)
    let columns = transform.columns(unitsPerPoint: 0.5)
    XCTAssertEqual(Array(columns[12...]), [15, 0, 20, 1])
    XCTAssertEqual(columns[0], 3)
  }

  /// `RECORD=1 swift test` writes new numbers after a deliberate change.
  func testMatchesTheRecordedTransforms() throws {
    let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
      .appendingPathComponent("Fixtures/transforms.json").resolvingSymlinksInPath()
    var fixtures = try XCTUnwrap(
      JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [[String: Any]])
    XCTAssertFalse(fixtures.isEmpty)
    let record = ProcessInfo.processInfo.environment["RECORD"] != nil
    for index in fixtures.indices {
      let steps = try XCTUnwrap(fixtures[index]["steps"] as? [[String: Any]])
      let name = fixtures[index]["name"] as? String ?? ""
      let result = Result { try ModelTransform(steps) }
      if record {
        fixtures[index]["columns"] = try? result.get().columns
        if case .failure(let error as ModelTransform.Unreadable) = result {
          fixtures[index]["error"] = error.message
        }
        continue
      }
      switch result {
      case .success(let transform):
        let expected = try XCTUnwrap(fixtures[index]["columns"] as? [Double], name)
        for (a, b) in zip(transform.columns, expected) {
          XCTAssertEqual(a, b, accuracy: 1e-9, name)
        }
      case .failure(let error as ModelTransform.Unreadable):
        XCTAssertEqual(error.message, fixtures[index]["error"] as? String, name)
      case .failure(let error): throw error
      }
    }
    if record {
      try JSONSerialization.data(withJSONObject: fixtures, options: [.prettyPrinted, .sortedKeys])
        .write(to: url)
    }
  }
}
