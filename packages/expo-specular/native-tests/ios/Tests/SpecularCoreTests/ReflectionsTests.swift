import XCTest
import simd

@testable import SpecularCore

/// SceneKit works out the reflections of `StudioLight` by itself. On Android that would freeze the app
/// for a moment, so they are made here and shipped as a file.
final class ReflectionsTests: XCTestCase {
  /// The first size is sharp and the last is for completely rough surfaces.
  private static let sizes = [128, 64, 32, 16, 8]

  /// Half floats, one per pixel: for every size and every row, that row of the six sides, in the
  /// order of OpenGL.
  private static let file = URL(fileURLWithPath: #filePath)
    .appendingPathComponent("../../../../../android/src/main/assets/expo-specular/studio.bin")
    .standardized

  /// `RECORD=1 swift test` writes a new file after a deliberate change to the light.
  func testAndroidHasTheSameLight() throws {
    let record = ProcessInfo.processInfo.environment["RECORD"] != nil
    let saved = record ? [] : try Self.read()
    let count = Self.sizes.map { $0 * $0 * 6 }.reduce(0, +)
    if !record { XCTAssertEqual(saved.count, count) }

    var result = [UInt16]()
    var index = 0
    for (level, size) in Self.sizes.enumerated() {
      let rough = Self.roughness(level: level)
      let directions = Self.directions(roughness: rough)
      for row in 0..<size {
        for side in 0..<6 {
          for column in 0..<size {
            defer { index += 1 }
            // Checking all of them would take long.
            guard record || index % 97 == 0 else { continue }
            let direction = Self.direction(side: side, row: row, column: column, size: size)
            let light = Self.light(from: direction, seen: directions)
            if record {
              result.append(Self.short(light).bitPattern)
            } else {
              XCTAssertEqual(
                Double(Float16(bitPattern: saved[index])), light, accuracy: light / 100)
            }
          }
        }
      }
    }
    if record {
      try result.withUnsafeBytes { try Data($0).write(to: Self.file) }
    }
  }

  private static func read() throws -> [UInt16] {
    try Data(contentsOf: file).withUnsafeBytes { Array($0.bindMemory(to: UInt16.self)) }
  }

  /// Seven bits after the point are plenty for light, and zeros make the file small.
  private static func short(_ value: Double) -> Float16 {
    Float16(bitPattern: (Float16(value).bitPattern + 4) & ~7)
  }

  /// How Filament spreads roughness over the sizes.
  private static func roughness(level: Int) -> Double {
    let part = Double(level) / Double(sizes.count - 1)
    let perceived = 1 - (1 - part).squareRoot()
    return perceived * perceived
  }

  /// Where a surface that faces +Z gets its reflections from, and how much each one counts (GGX).
  private static func directions(roughness: Double) -> [(SIMD3<Double>, Double)] {
    guard roughness > 0 else { return [([0, 0, 1], 1)] }
    let count = 1024
    return (0..<count).compactMap { index in
      let turn = 2 * Double.pi * Double(index) / Double(count)
      var (bits, part, spread) = (index, 0.5, 0.0)
      while bits > 0 {
        spread += Double(bits & 1) * part
        bits >>= 1
        part /= 2
      }
      let square = roughness * roughness
      let cosine = ((1 - spread) / (1 + (square - 1) * spread)).squareRoot()
      let sine = (1 - cosine * cosine).squareRoot()
      let half = SIMD3(sine * cos(turn), sine * sin(turn), cosine)
      let light = 2 * cosine * half - [0, 0, 1]
      return light.z > 0 ? (light, light.z) : nil
    }
  }

  private static func light(
    from normal: SIMD3<Double>, seen directions: [(SIMD3<Double>, Double)]
  ) -> Double {
    let up: SIMD3<Double> = abs(normal.z) < 0.999 ? [0, 0, 1] : [1, 0, 0]
    let side = simd_normalize(simd_cross(up, normal))
    let axes = simd_double3x3(side, simd_cross(normal, side), normal)
    var (total, weights) = (0.0, 0.0)
    for (direction, weight) in directions {
      let toLight = axes * direction
      total += weight * brightness(toLight)
      weights += weight
    }
    return total / weights
  }

  private static func brightness(_ direction: SIMD3<Double>) -> Double {
    StudioLight.brightness(
      azimuth: atan2(direction.x, direction.z) * 180 / .pi,
      elevation: asin(min(max(direction.y, -1), 1)) * 180 / .pi)
  }

  private static func direction(side: Int, row: Int, column: Int, size: Int) -> SIMD3<Double> {
    let s = (Double(column) + 0.5) / Double(size) * 2 - 1
    let t = (Double(row) + 0.5) / Double(size) * 2 - 1
    let directions: [SIMD3<Double>] = [
      [1, -t, -s], [-1, -t, s], [s, 1, t], [s, -1, -t], [s, -t, 1], [-s, -t, -1],
    ]
    return simd_normalize(directions[side])
  }
}
