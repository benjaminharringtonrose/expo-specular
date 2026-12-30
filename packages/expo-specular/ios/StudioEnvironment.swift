import CoreGraphics
import Foundation

/// Turns `StudioLight` into a picture that SceneKit can light a scene with.
enum StudioEnvironment {
  /// Half floats, because the soft boxes are brighter than white.
  private static let pixels: Data = {
    let half = StudioLight.pixels().flatMap { value -> [UInt16] in
      let bits = Float16(value).bitPattern
      return [bits, bits, bits, Float16(1).bitPattern]
    }
    return half.withUnsafeBytes { Data($0) }
  }()

  /// Every view needs a picture of its own. SceneKit prepares the light once for each picture, and
  /// a second view that starts at the same time can use it half finished: without reflections, or
  /// in the wrong color.
  static func makeImage() -> CGImage? {
    let info = CGBitmapInfo(
      rawValue: CGImageAlphaInfo.noneSkipLast.rawValue
        | CGBitmapInfo.floatComponents.rawValue
        | CGBitmapInfo.byteOrder16Little.rawValue)
    guard
      let space = CGColorSpace(name: CGColorSpace.extendedLinearSRGB),
      let data = CGDataProvider(data: pixels as CFData)
    else { return nil }
    return CGImage(
      width: StudioLight.width, height: StudioLight.height, bitsPerComponent: 16, bitsPerPixel: 64,
      bytesPerRow: StudioLight.width * 8, space: space, bitmapInfo: info, provider: data,
      decode: nil, shouldInterpolate: true, intent: .defaultIntent)
  }
}
