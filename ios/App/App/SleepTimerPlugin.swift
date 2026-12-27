import Capacitor
import Foundation

/// Minuterie de sommeil. Elle vit ici, et non dans la page, parce que la page est figée
/// quand l'écran est verrouillé alors que l'app continue de lire le son.
@objc(SleepTimerPlugin)
public class SleepTimerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SleepTimerPlugin"
    public let jsName = "SleepTimer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise)
    ]

    /// Le son baisse doucement pendant les dernières secondes.
    private let fadeSeconds: TimeInterval = 20
    /// Au-delà, l'app dormait (lecture déjà en pause) : on n'arrête pas une lecture reprise depuis.
    private let latestSeconds: TimeInterval = 30
    private let queue = DispatchQueue(label: "app.tajwid.sleep-timer")
    private var timer: DispatchSourceTimer?
    private var endsAt = Date()
    private var faded = false

    @objc func start(_ call: CAPPluginCall) {
        guard let milliseconds = call.getDouble("endsAt") else {
            call.reject("endsAt manque")
            return
        }
        queue.async {
            self.clear()
            self.endsAt = Date(timeIntervalSince1970: milliseconds / 1000)
            let timer = DispatchSource.makeTimerSource(queue: self.queue)
            timer.schedule(deadline: .now() + 1, repeating: 1)
            timer.setEventHandler { [weak self] in self?.tick() }
            self.timer = timer
            timer.resume()
            call.resolve()
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        queue.async {
            self.clear()
            call.resolve()
        }
    }

    private func tick() {
        let remaining = endsAt.timeIntervalSinceNow
        if remaining > fadeSeconds { return }
        if remaining > 0 {
            faded = true
            setVolume(Float(remaining / fadeSeconds))
            return
        }
        if remaining > -latestSeconds {
            send("pause")
            // Le module garde le volume du moment de la pause pour la reprise : on remet 1, puis on le lui redonne.
            setVolume(1)
            send("pause")
            faded = false
        }
        clear()
    }

    private func clear() {
        timer?.cancel()
        timer = nil
        if faded {
            faded = false
            setVolume(1)
        }
    }

    private func setVolume(_ volume: Float) {
        send("setVolume", ["volume": volume])
    }

    /// Donne un ordre au module audio pour la sourate en cours, comme le ferait la page.
    private func send(_ method: String, _ options: [String: Any] = [:]) {
        var assetId = ""
        run("getQueueState", [:]) { assetId = $0["assetId"] as? String ?? "" }
        if assetId.isEmpty { return }
        var options = options
        options["assetId"] = assetId
        run(method, options) { _ in }
    }

    private func run(_ method: String, _ options: [String: Any], _ done: @escaping ([String: Any]) -> Void) {
        let selector = NSSelectorFromString("\(method):")
        guard let audio = bridge?.plugin(withName: "NativeAudio"), audio.responds(to: selector) else { return }
        let call: CAPPluginCall? = CAPPluginCall(
            callbackId: "sleep-timer",
            methodName: method,
            options: options,
            success: { result, _ in done(result?.data ?? [:]) },
            error: { error in CAPLog.print("Minuterie de sommeil :", error?.message ?? method) }
        )
        if let call { _ = audio.perform(selector, with: call) }
    }
}
