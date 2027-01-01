import XCTest

/** Walks the main screens against scripts/mock-server.mjs (running on :3000), leaving a picture of each. */
final class ScreensTests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = false }

    private func launch(_ arguments: [String]) {
        app.launchArguments = ["-AppleLanguages", "(es)", "-AppleLocale", "es_CO"] + arguments
        app.launch()
    }

    private func allowNotifications() {
        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        if alert.waitForExistence(timeout: 5) { alert.buttons.element(boundBy: alert.buttons.count - 1).tap() }
    }

    private func picture(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func text(_ fragment: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", fragment)).firstMatch
    }

    private func wait(_ element: XCUIElement, _ what: String) {
        if !element.waitForExistence(timeout: 20) {
            picture("fallo")
            XCTFail("No aparece: \(what)")
        }
    }

    func testSigningInWithAPhone() {
        launch(["-devSignedOut"])
        let phone = app.textFields["Teléfono"]
        wait(phone, "el teléfono")
        picture("01-entrar")
        phone.tap()
        phone.typeText("+573001234567")
        app.buttons["Enviar código"].firstMatch.tap()
        let code = app.textFields["Código"]
        wait(code, "el código")
        code.tap()
        code.typeText("123456")
        picture("02-codigo")
        app.buttons["Entrar"].tap()
        allowNotifications()
        wait(text("Café Aurora"), "la bandeja")
    }

    func testConversation() {
        launch(["-devCustomerToken", "demo"])
        allowNotifications()
        wait(text("Café Aurora"), "la bandeja")
        picture("03-bandeja")

        text("Café Aurora").tap()
        wait(text("¿Cómo lo quieres?"), "los mensajes")
        sleep(2) // The photo loads.
        picture("04-conversacion")

        let composer = app.descendants(matching: .any)["composer"].firstMatch
        composer.tap()
        composer.typeText("Paso a las cinco")
        app.buttons["Enviar"].tap()
        wait(app.staticTexts["Paso a las cinco"], "el mensaje enviado")
        picture("05-enviado")

        app.staticTexts["Paso a las cinco"].press(forDuration: 1.5)
        wait(app.buttons["Responder"], "las acciones del mensaje")
        picture("06-acciones")
        app.buttons["Responder"].tap()

        app.navigationBars.buttons.element(boundBy: 0).tap()
        wait(app.buttons["Ajustes"], "la bandeja otra vez")
        app.buttons["Ajustes"].tap()
        wait(text("+573001234567"), "los ajustes")
        picture("07-ajustes")
    }

    /** Run apart, with the simulator already in dark mode (.github/workflows/ios.yml). */
    func testRequestsInTheDark() {
        launch(["-devCustomerToken", "demo"])
        allowNotifications()
        wait(text("Café Aurora"), "la bandeja")
        picture("08-bandeja-oscura")
        app.segmentedControls.buttons.element(boundBy: 1).tap()
        wait(text("Librería Central"), "las solicitudes")
        picture("09-solicitudes")
        text("Librería Central").tap()
        wait(app.buttons["Aceptar"], "aceptar la solicitud")
        picture("10-solicitud")
        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.segmentedControls.buttons.element(boundBy: 0).tap()
        text("Café Aurora").tap()
        wait(text("¿Cómo lo quieres?"), "los mensajes")
        picture("11-conversacion-oscura")
    }
}
