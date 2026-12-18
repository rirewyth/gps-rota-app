import UIKit
import Flutter
import MessageUI
import CoreLocation
import CoreBluetooth

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate, MFMessageComposeViewControllerDelegate, CLLocationManagerDelegate, CBPeripheralManagerDelegate, FlutterStreamHandler {

  private var beaconLocationManager: CLLocationManager?
  private var beaconPeripheralManager: CBPeripheralManager?
  private var beaconEventSink: FlutterEventSink?
  private var activeBeaconConstraint: CLBeaconIdentityConstraint?
  private var pendingBeaconAdvertisement: [String: Any]?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)

    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "RotaSmsChannel") {
      let smsChannel = FlutterMethodChannel(
        name: "com.rotaplus.emniyetteyim/sms",
        binaryMessenger: registrar.messenger()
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

    if let beaconRegistrar = engineBridge.pluginRegistry.registrar(forPlugin: "RotaIBeaconChannel") {
      let beaconChannel = FlutterMethodChannel(
        name: "com.rotaplus.emniyetteyim/ibeacon",
        binaryMessenger: beaconRegistrar.messenger()
      )
      let beaconEventChannel = FlutterEventChannel(
        name: "com.rotaplus.emniyetteyim/ibeacon_events",
        binaryMessenger: beaconRegistrar.messenger()
      )
      beaconEventChannel.setStreamHandler(self)

      beaconChannel.setMethodCallHandler { [weak self] (call: FlutterMethodCall, result: @escaping FlutterResult) in
        guard let self = self else { return }
        switch call.method {
        case "startRanging":
          let args = call.arguments as? [String: Any]
          let uuidStr = (args?["uuid"] as? String) ?? "E2C56DB5-DFFB-48D2-B060-D0F5A71096E0"
          self.startIBeaconRanging(uuidString: uuidStr, result: result)
        case "stopRanging":
          self.stopIBeaconRanging()
          result(true)
        case "startAdvertising":
          let args = call.arguments as? [String: Any]
          let uuidStr = (args?["uuid"] as? String) ?? "E2C56DB5-DFFB-48D2-B060-D0F5A71096E0"
          let major = (args?["major"] as? NSNumber)?.uint16Value ?? 1
          let minor = (args?["minor"] as? NSNumber)?.uint16Value ?? 101
          self.startIBeaconAdvertising(uuidString: uuidStr, major: major, minor: minor, result: result)
        case "stopAdvertising":
          self.stopIBeaconAdvertising()
          result(true)
        default:
          result(FlutterMethodNotImplemented)
        }
      }
    }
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

  // MARK: - iBeacon Mesh Support
  func onListen(withArguments arguments: Any?, eventSink events: @escaping FlutterEventSink) -> FlutterError? {
    self.beaconEventSink = events
    return nil
  }

  func onCancel(withArguments arguments: Any?) -> FlutterError? {
    self.beaconEventSink = nil
    return nil
  }

  private func startIBeaconRanging(uuidString: String, result: @escaping FlutterResult) {
    guard let uuid = UUID(uuidString: uuidString) else {
      result(false)
      return
    }
    if beaconLocationManager == nil {
      let mgr = CLLocationManager()
      mgr.delegate = self
      beaconLocationManager = mgr
    }
    beaconLocationManager?.requestWhenInUseAuthorization()
    let constraint = CLBeaconIdentityConstraint(uuid: uuid)
    activeBeaconConstraint = constraint
    beaconLocationManager?.startRangingBeacons(satisfying: constraint)
    result(true)
  }

  private func stopIBeaconRanging() {
    if let constraint = activeBeaconConstraint {
      beaconLocationManager?.stopRangingBeacons(satisfying: constraint)
      activeBeaconConstraint = nil
    }
  }

  private func startIBeaconAdvertising(uuidString: String, major: UInt16, minor: UInt16, result: @escaping FlutterResult) {
    guard let uuid = UUID(uuidString: uuidString) else {
      result(false)
      return
    }
    let region = CLBeaconRegion(uuid: uuid, major: major, minor: minor, identifier: "com.rotaplus.emniyetteyim.mesh")
    let data = region.peripheralData(withMeasuredPower: nil) as? [String: Any]
    pendingBeaconAdvertisement = data
    if beaconPeripheralManager == nil {
      beaconPeripheralManager = CBPeripheralManager(delegate: self, queue: nil)
    } else if beaconPeripheralManager?.state == .poweredOn, let adData = data {
      beaconPeripheralManager?.stopAdvertising()
      beaconPeripheralManager?.startAdvertising(adData)
    }
    result(true)
  }

  private func stopIBeaconAdvertising() {
    pendingBeaconAdvertisement = nil
    beaconPeripheralManager?.stopAdvertising()
  }

  func locationManager(_ manager: CLLocationManager, didRange beacons: [CLBeacon], satisfying beaconConstraint: CLBeaconIdentityConstraint) {
    let payload: [[String: Any]] = beacons.map { beacon in
      let prox: String
      switch beacon.proximity {
      case .immediate: prox = "immediate"
      case .near: prox = "near"
      case .far: prox = "far"
      default: prox = "unknown"
      }
      return [
        "uuid": beacon.uuid.uuidString,
        "major": beacon.major.intValue,
        "minor": beacon.minor.intValue,
        "rssi": beacon.rssi,
        "proximity": prox,
      ]
    }
    DispatchQueue.main.async { [weak self] in
      self?.beaconEventSink?(payload)
    }
  }

  func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
    if peripheral.state == .poweredOn, let adData = pendingBeaconAdvertisement {
      peripheral.stopAdvertising()
      peripheral.startAdvertising(adData)
    }
  }
}
