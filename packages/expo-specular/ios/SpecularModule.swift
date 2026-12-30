import ExpoModulesCore

public final class SpecularModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Specular")

    View(SpecularView.self) {
      Events("onLoad", "onError", "onPhaseEnd")

      Prop("modelUri") { (view, uri: URL?) in view.modelUri = uri }
      Prop("name") { (view, name: String?) in view.name = name ?? "" }
      Prop("nameStyle") { (view, style: NameStyle?) in view.nameStyle = style ?? NameStyle() }
      Prop("nameSurface") { (view, surface: String) in view.nameSurface = surface }
      Prop("phase") { (view, phase: String) in
        view.phase = MotionPhase(rawValue: phase) ?? .idle
      }
      Prop("spinSpeed") { (view, degrees: Double) in view.spinSpeed = degrees * .pi / 180 }
      Prop("fill") { (view, fill: Double) in view.fill = fill }
      Prop("gestureEnabled") { (view, enabled: Bool) in view.gestureEnabled = enabled }
      Prop("afterDrag") { (view, action: String) in view.staysPut = action == "stay" }

      OnViewDidUpdateProps { view in view.propsDidUpdate() }
    }
  }
}
