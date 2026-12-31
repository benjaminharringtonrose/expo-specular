import ExpoModulesCore

public final class SpecularModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Specular")

    View(SpecularView.self) {
      Events("onLoad", "onError", "onTransitionEnd")

      Prop("modelUri") { (view, uri: URL?) in view.modelUri = uri }
      Prop("labels") { (view, labels: [String: Label]?) in view.labels = labels ?? [:] }
      Prop("mode") { (view, mode: String) in
        view.mode = MotionMode(rawValue: mode) ?? .idle
      }
      Prop("modelTransform") { (view, steps: [[String: Any]]?) in
        view.modelTransform = steps ?? []
      }
      Prop("spinSpeed") { (view, degrees: Double) in view.spinSpeed = degrees * .pi / 180 }
      Prop("fill") { (view, fill: Double) in view.fill = fill }
      Prop("gestureEnabled") { (view, enabled: Bool) in view.gestureEnabled = enabled }
      Prop("afterDrag") { (view, action: String) in view.staysPut = action == "stay" }

      OnViewDidUpdateProps { view in view.propsDidUpdate() }
    }
  }
}
