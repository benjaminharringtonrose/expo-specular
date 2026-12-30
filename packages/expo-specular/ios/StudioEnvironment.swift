import CoreGraphics
import Foundation

/// Turns `StudioLight` into a picture that SceneKit can light a scene with.
enum StudioEnvironment {
  /// Half floats, because the soft boxes are brighter than white.
  static let image: CGImage? = {
    let half = StudioLight.pixels().flatMap { value -> [UInt16] in
      let bits = Float16(value).bitPattern
      return [bits, bits, bits, Float16(1).bitPattern]
    }
    let info = CGBitmapInfo(
      rawValue: CGImageAlphaInfo.noneSkipLast.rawValue
        | CGBitmapInfo.floatComponents.rawValue
        | CGBitmapInfo.byteOrder16Little.rawValue)
    guard
      let space = CGColorSpace(name: CGColorSpace.extendedLinearSRGB),
      let data = CGDataProvider(data: half.withUnsafeBytes { Data($0) } as CFData)
    else { return nil }
    return CGImage(
      width: StudioLight.width, height: StudioLight.height, bitsPerComponent: 16, bitsPerPixel: 64,
      bytesPerRow: StudioLight.width * 8, space: space, bitmapInfo: info, provider: data,
      decode: nil, shouldInterpolate: true, intent: .defaultIntent)
  }()
}
