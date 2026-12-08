import UIKit
import Flutter
import MessageUI
import flutter_local_notifications

@UIApplicationMain
@objc class AppDelegate: FlutterAppDelegate, MFMessageComposeViewControllerDelegate {
  
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    GeneratedPluginRegistrant.register(with: self)

    if let messenger = (window?.rootViewController as? FlutterViewController)?.binaryMessenger
        ?? self.registrar(forPlugin: "RotaSmsChannel")?.messenger() {
      let smsChannel = FlutterMethodChannel(
        name: "com.rotaplus.emniyetteyim/sms",
        binaryMessenger: messenger
      )

      smsChannel.setMethodCallHandler({
        [weak self] (call: FlutterMethodCall, result: @escaping FlutterResult) -> Void in
        if call.method == "sendSms" {
          guard let args = call.arguments as? [String: Any],
                let phone = args["phone"] as? String,
                let message = args["message"] as? String else {
            result(FlutterError(code: "INVALID_ARGUMENTS", message: "Invalid arguments", details: nil))
            return
          }
          self?.sendSms(phone: phone, message: message, result: result)
        } else {
          result(FlutterMethodNotImplemented)
        }
      })
    }

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
  
  private var flutterResult: FlutterResult?

  func sendSms(phone: String, message: String, result: @escaping FlutterResult) {
    if !MFMessageComposeViewController.canSendText() {
      result(FlutterError(code: "UNAVAILABLE", message: "SMS services are not available", details: nil))
      return
    }
    let composeVC = MFMessageComposeViewController()
    composeVC.messageComposeDelegate = self
    composeVC.recipients = [phone]
    composeVC.body = message
    self.flutterResult = result
    DispatchQueue.main.async {
      let rootVC = UIApplication.shared.connectedScenes
          .compactMap { $0 as? UIWindowScene }
          .flatMap { $0.windows }
          .first { $0.isKeyWindow }?.rootViewController
      if let rootVC = rootVC ?? self.window?.rootViewController {
        rootVC.present(composeVC, animated: true, completion: nil)
      } else {
        self.flutterResult?(false)
        self.flutterResult = nil
      }
    }
  }
  
  func messageComposeViewController(_ controller: MFMessageComposeViewController, didFinishWith result: MessageComposeResult) {
    controller.dismiss(animated: true, completion: nil)
    self.flutterResult?(result == .sent)
    self.flutterResult = nil
  }
}
