import Foundation

/// The app's own transform of the model, written like React Native's `transform` style.
///
/// `ModelTransform.kt` is the same code in Kotlin. Change both together:
/// `fixtures/transforms.json` holds them to the same numbers.
public struct ModelTransform: Equatable, Sendable {
  public struct Unreadable: Error, Equatable {
    public let message: String
  }

  public static let identity = ModelTransform()

  /// A 4 by 4 matrix, columns first. +Y is up and the last column is in points.
  public let columns: [Double]

  /// How much bigger the model can get in any direction.
  public var scale: Double {
    [0, 4, 8].map { length(columns[$0..<($0 + 3)]) }.max()!
  }

  /// How far the model moves, in points.
  public var distance: Double { length(columns[12..<15]) }

  private init() {
    columns = Self.unit
  }

  /// The steps apply from last to first, like they do in React Native.
  public init(_ steps: [[String: Any]]) throws {
    var result = Self.unit
    for (name, value) in steps.flatMap({ $0 }) {
      result = Self.multiply(result, try Self.matrix(name, value))
    }
    // In React Native +Y is down. Flipping it before and after gives the same picture with +Y up.
    for index in [1, 4, 6, 9, 13] {
      result[index] = 0 - result[index]
    }
    columns = result
  }

  /// The same matrix with the last column in the units of the model.
  public func columns(unitsPerPoint: Double) -> [Double] {
    columns.enumerated().map {
      (12..<15).contains($0.offset) ? $0.element * unitsPerPoint : $0.element
    }
  }

  // MARK: Reading

  private static let unit = scaling(1, 1, 1)

  private static func matrix(_ name: String, _ value: Any) throws -> [Double] {
    switch name {
    case "rotate", "rotateZ":
      let (s, c) = try angle(name, value)
      return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    case "rotateX":
      let (s, c) = try angle(name, value)
      return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
    case "rotateY":
      let (s, c) = try angle(name, value)
      return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]
    case "scale":
      let size = try number(name, value)
      return scaling(size, size, size)
    case "scaleX": return scaling(try number(name, value), 1, 1)
    case "scaleY": return scaling(1, try number(name, value), 1)
    case "scaleZ": return scaling(1, 1, try number(name, value))
    case "translateX": return moving(try number(name, value), 0, 0)
    case "translateY": return moving(0, try number(name, value), 0)
    case "translateZ": return moving(0, 0, try number(name, value))
    case "matrix":
      let values = try (value as? [Any] ?? []).map { try number(name, $0) }
      guard values.count == 16, values[3] == 0, values[7] == 0, values[11] == 0, values[15] == 1
      else {
        throw Unreadable(
          message: "\"matrix\" in modelTransform needs 16 numbers without perspective.")
      }
      return values
    default:
      throw Unreadable(message: "modelTransform doesn't support \"\(name)\".")
    }
  }

  private static func number(_ name: String, _ value: Any) throws -> Double {
    guard let number = (value as? NSNumber)?.doubleValue, number.isFinite else {
      throw Unreadable(message: "\"\(name)\" in modelTransform needs a number.")
    }
    return number
  }

  private static func angle(_ name: String, _ value: Any) throws -> (sin: Double, cos: Double) {
    let text = value as? String ?? ""
    let units = ["deg": Double.pi / 180, "rad": 1]
    guard let unit = units[String(text.suffix(3))], let amount = Double(text.dropLast(3)),
      amount.isFinite
    else {
      throw Unreadable(
        message: "\"\(name)\" in modelTransform needs an angle such as \"45deg\" or \"1.5rad\".")
    }
    return (sin(amount * unit), cos(amount * unit))
  }

  // MARK: Matrices

  private static func scaling(_ x: Double, _ y: Double, _ z: Double) -> [Double] {
    [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]
  }

  private static func moving(_ x: Double, _ y: Double, _ z: Double) -> [Double] {
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]
  }

  private static func multiply(_ a: [Double], _ b: [Double]) -> [Double] {
    (0..<16).map { index in
      let (column, row) = (index / 4 * 4, index % 4)
      return a[row] * b[column] + a[row + 4] * b[column + 1] + a[row + 8] * b[column + 2]
        + a[row + 12] * b[column + 3]
    }
  }

  private func length(_ vector: ArraySlice<Double>) -> Double {
    vector.reduce(0) { $0 + $1 * $1 }.squareRoot()
  }
}
