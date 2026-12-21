import SwiftUI
import CoreLocation

@MainActor final class NOWModel: ObservableObject {
    @Published var user: UserView?
    @Published var radar: RadarViewModel?
    @Published var latestInterestAlert: String?
    private var knownNotificationIds = Set<String>()
    private var didLoadNotifications = false
    @Published var activities: [ActivityType] = []
    @Published var communities: [Community] = []
    @Published var communityEvents: [String:[CommunityEvent]] = [:]
    @Published var history: [HistoryItem] = []
    @Published var conversations: [HistoryItem] = []
    @Published var directConversations: [DirectConversation] = []
    @Published var attendanceReviews: [AttendanceReview] = []
    @Published var people: [PersonSummary] = []
    @Published var friendRequests: [PersonSummary] = []
    @Published var typingPeople: [String:[PersonSummary]] = [:]
    @Published var publicProfiles: [String:PublicPersonProfile] = [:]
    @Published var messages: [String:[ChatMessage]] = [:]
    @Published var challenge: AuthChallenge?
    @Published var appleSignInEnabled = false
    @Published var appleChallenge: OIDCChallenge?
    @Published var isDemo = false
    @Published var privacyURL = ""
    @Published var supportEmail: String?
    @Published var isBusy = false
    @Published var isRestoring = true
    @Published var error: String?
    @Published var showSafety = false
    @Published var dismissedMatches = Set<String>()
    let location = NOWLocation()
    private let client = NOWClient()
    private var refreshTask: Task<Void,Never>?
    private var typingTasks: [String:Task<Void,Never>] = [:]
    private var activeTypingChats = Set<String>()

    static let preview: NOWModel = { let value = NOWModel(); value.isRestoring = false; return value }()

    func restore() async {
        guard isRestoring else { return }
        do {
            let config = try await client.config(); activities = config.activities; isDemo = config.demo; appleSignInEnabled = config.providers?.apple ?? false; privacyURL = config.privacyUrl; supportEmail = config.supportEmail
            if await client.hasSession() { user = try await client.me(); await refreshRadar(); startPolling() }
        } catch { self.error = error.localizedDescription }
        isRestoring = false
    }

    func retryConnection() async { isRestoring = true; error = nil; await restore() }

    func demoLogin() async { await run { user = try await client.demoLogin(); await refreshRadar(); startPolling() } }
    func requestCode(email: String, name: String?, birthDate: String?, country: String?, terms: Bool, mode: String) async { await run { challenge = try await client.requestCode(email: email, displayName: name, birthDate: birthDate, country: country, terms: terms, mode: mode) } }
    func prepareAppleSignIn() async { guard appleSignInEnabled else { return }; await run { appleChallenge = try await client.oidcNonce("apple") } }
    func signInApple(_ token: String, name: String?, birthDate: String?, country: String?, terms: Bool) async { guard let appleChallenge else { error = "Prepara de nuevo el acceso con Apple."; return }; await run { user = try await client.oidcLogin("apple", token: token, nonce: appleChallenge, displayName: name, birthDate: birthDate, country: country, terms: terms); self.appleChallenge = nil; challenge = nil; await refreshRadar(); startPolling() } }
    func verifyCode(_ code: String) async { guard let challenge else { return }; await run { user = try await client.verifyCode(challenge, code: code); self.challenge = nil; await refreshRadar(); startPolling() } }
    private var radarVersion = 0
    func refreshRadar() async {
        guard let account = user?.id else { return }
        radarVersion += 1
        let version = radarVersion
        do {
            let next = try await client.radar()
            guard user?.id == account, radarVersion == version, !Task.isCancelled else { return }
            radar = next
            let notes = try await client.notifications()
            guard user?.id == account, radarVersion == version, !Task.isCancelled else { return }
            if didLoadNotifications, let fresh = notes.first(where: { $0.kind == "interest" && !knownNotificationIds.contains($0.id) }) {
                latestInterestAlert = fresh.title
            }
            knownNotificationIds = Set(notes.map(\.id))
            didLoadNotifications = true
        } catch { if user?.id == account && radarVersion == version && !Task.isCancelled { self.error = error.localizedDescription } }
    }
    func loadCommunities() async { await run { communities = try await client.communities() } }
    func loadCommunityEvents(_ id: String) async { await run { communityEvents[id] = try await client.communityEvents(id) } }
    func loadProfile() async { await run { history = try await client.history(); people = try await client.people(); friendRequests = try await client.friendRequests(); user = try await client.me() } }
    func loadConversations() async { await run { async let groups = client.conversations(); async let direct = client.directConversations(); async let reviews = client.attendanceReviews(); conversations = try await groups; directConversations = try await direct; attendanceReviews = try await reviews } }
    func answerAttendanceReview(_ review: AttendanceReview, attended: Bool) async { await run { try await client.answerAttendanceReview(review, attended: attended); attendanceReviews.removeAll { $0.id == review.id } } }
    func loadMessages(_ id: String) async { await run { messages[id] = try await client.messages(id) } }
    func loadChatState(_ id: String) async { await run { messages[id] = try await client.messages(id); try await client.readMessages(id); typingPeople[id] = try await client.typing(id) } }
    func setChatTyping(_ id: String, _ value: Bool) async {
        if value {
            guard activeTypingChats.insert(id).inserted else { return }
            typingTasks[id] = Task { try? await Task.sleep(for: .milliseconds(350)); if !Task.isCancelled { try? await client.setTyping(id, true) } }
        } else {
            activeTypingChats.remove(id); typingTasks[id]?.cancel(); typingTasks[id] = nil
            do { try await client.setTyping(id, false) } catch { }
        }
    }
    func sendMessage(_ id: String, body: String) async { await run { try await client.setTyping(id, false); try await client.sendMessage(id, body: body); messages[id] = try await client.messages(id); conversations = try await client.conversations() } }
    func loadDirectMessages(_ id: String) async { await run { messages["direct-"+id] = try await client.directMessages(id); try await client.readDirectMessages(id) } }
    func sendDirectMessage(_ id: String, body: String) async { await run { try await client.sendDirectMessage(id, body: body); messages["direct-"+id] = try await client.directMessages(id) } }
    func requestFriend(_ id: String) async { await run { _ = try await client.requestFriend(id); friendRequests = try await client.friendRequests() } }
    func acceptFriendRequest(_ id: String) async { await run { try await client.acceptFriendRequest(id); friendRequests = try await client.friendRequests() } }
    func declineFriendRequest(_ id: String) async { await run { try await client.declineFriendRequest(id); friendRequests = try await client.friendRequests() } }
    func loadPublicProfile(_ id: String) async { await run { publicProfiles[id] = try await client.publicPerson(id) } }
    func report(_ person: String, match: String, details: String) async { await run { try await client.report(person, match: match, details: details) } }
    func reportDirectMessage(_ person: String, message: String, details: String) async { await run { try await client.reportDirectMessage(person, message: message, details: details) } }
    func block(_ person: String) async { await run { try await client.block(person); await refreshRadar() } }
    func updateName(_ name: String) async { await run { user = try await client.updateName(name) } }
    func updateAvatar(_ data: Data) async {
        await run {
            guard let image = UIImage(data: data) else { throw NOWClientError.message("No pudimos abrir esa foto.") }
            let size = CGSize(width: 256, height: 256)
            let result = UIGraphicsImageRenderer(size: size).image { _ in
                let side = min(image.size.width, image.size.height)
                let origin = CGPoint(x: (image.size.width-side)/2, y: (image.size.height-side)/2)
                image.draw(in: CGRect(x: -origin.x*size.width/side, y: -origin.y*size.height/side, width: image.size.width*size.width/side, height: image.size.height*size.height/side))
            }
            guard let jpeg = result.jpegData(compressionQuality: 0.78) else { throw NOWClientError.message("No pudimos preparar esa foto.") }
            user = try await client.avatar("data:image/jpeg;base64," + jpeg.base64EncodedString())
        }
    }
    func removeAvatar() async { await run { user = try await client.avatar(nil) } }
    func join(_ id: String, code: String) async { await run { try await client.join(id, code: code); communities = try await client.communities(); user = try await client.me() } }
    func requestLocation(demo: Bool = false) async -> Bool {
        error = nil
        guard let account = user?.id else { return false }
        do {
            if demo && isDemo { location.useDemoCampus() }
            else { guard try await location.request() else { return false } }
            guard account == user?.id else { location.clear(); return false }
            try await client.consentLocation(true)
            return account == user?.id
        } catch { location.clear(); self.error = error.localizedDescription; return false }
    }

    func createIntent(activity: String, subtype: String, minutes: Int, radius: Int, visibility: String, communityID: String?, accessible: Bool, startsIn: Int) async {
        guard let coordinate = location.coordinate else { error = "Activa la ubicación para entrar en el radar."; return }
        defer { location.clear() }
        let community = user?.communities.first(where: { $0.verified && $0.id == communityID })?.id
        if visibility == "community", community == nil { error = "Verifica una comunidad antes de usarla."; return }
        await run {
            try await client.createIntent(activity: activity, subtype: subtype, minutes: minutes, radius: radius, visibility: visibility, communityId: visibility == "community" ? community : nil, accessible: accessible, startsIn: startsIn, latitude: coordinate.latitude, longitude: coordinate.longitude)
            await refreshRadar()
        }
    }

    func cancelIntent(_ id: String) async { await run { try await client.cancelIntent(id); await refreshRadar() } }
    func respond(_ id: String, response: String) async { await run { _ = try await client.respond(id, response: response); await refreshRadar() } }
    func checkIn(_ id: String) async { await run { _ = try await client.checkIn(id); await refreshRadar() } }
    func safeExit(_ id: String) async { await run { try await client.safeExit(id); await refreshRadar() } }
    func completeDemo(_ id: String) async { await run { _ = try await client.completeDemo(id); user = try await client.me(); await refreshRadar() } }
    func withdrawLocation() async { await run { try await client.withdrawLocation(); location.clear(); user?.preferences.interestAlerts = false; await refreshRadar() } }
    func setNotifications(_ enabled: Bool) async { await run { user = try await client.preferences(notifications: enabled) } }
    func saveInterests(_ interests: [String], subtypes: [String:[String]], alerts: Bool) async { defer { location.clear() }; if alerts && location.coordinate == nil { error = "Para avisarte de NOWs cercanos, activa tu ubicación aproximada primero."; return }; await run { user = try await client.saveInterests(interests, subtypes: subtypes, alerts: alerts, location: location.coordinate) } }
    func logout() async { await client.logoutRemote(); reset() }
    func deleteAccount() async { await run { try await client.deleteAccount(); reset() } }

    func share(_ match: MatchView) {
        guard let venue = match.venue else { return }
        let text = "Mi NOW: \(match.activity.label), \(match.scheduledAt.formattedTime), \(venue.name), \(venue.address). \(match.size) personas."
        guard let controller = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow?.rootViewController }).first else { return }
        controller.present(UIActivityViewController(activityItems: [text], applicationActivities: nil), animated: true)
    }

    private func reset() {
        radarVersion += 1
        refreshTask?.cancel()
        refreshTask = nil
        typingTasks.values.forEach { $0.cancel() }
        typingTasks.removeAll()
        activeTypingChats.removeAll()
        knownNotificationIds.removeAll()
        didLoadNotifications = false
        latestInterestAlert = nil
        user = nil; radar = nil; challenge = nil; appleChallenge = nil
        history = []; conversations = []; directConversations = []; attendanceReviews = []
        people = []; friendRequests = []; communities = []; communityEvents = [:]
        messages = [:]; typingPeople = [:]; publicProfiles = [:]
        dismissedMatches.removeAll()
        showSafety = false
        location.clear()
    }
    private func startPolling() { refreshTask?.cancel(); refreshTask = Task { while !Task.isCancelled { try? await Task.sleep(for: .seconds(5)); await refreshRadar() } } }
    private func run(_ operation: () async throws -> Void) async { isBusy = true; error = nil; defer { isBusy = false }; do { try await operation() } catch { self.error = error.localizedDescription } }
}

@MainActor final class NOWLocation: NSObject, ObservableObject, @preconcurrency CLLocationManagerDelegate {
    @Published private(set) var coordinate: CLLocationCoordinate2D?
    private let manager = CLLocationManager()
    private var continuation: CheckedContinuation<Bool,Error>?
    private var timeoutTask: Task<Void,Never>?
    var isDenied: Bool { manager.authorizationStatus == .denied || manager.authorizationStatus == .restricted }

    override init() { super.init(); manager.delegate = self; manager.desiredAccuracy = kCLLocationAccuracyHundredMeters }
    func request() async throws -> Bool {
        switch manager.authorizationStatus {
        case .denied, .restricted: throw NOWClientError.message("La ubicación está desactivada. Puedes permitirla en Ajustes.")
        case .authorizedAlways, .authorizedWhenInUse:
            if let location = manager.location, Date().timeIntervalSince(location.timestamp) < 120 { coordinate = location.coordinate; return true }
        default: break
        }
        guard continuation == nil else { throw NOWClientError.message("Ya hay una solicitud de ubicación en curso.") }
        return try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { pending in
                continuation = pending
                timeoutTask = Task { @MainActor [weak self] in
                    try? await Task.sleep(for: .seconds(20))
                    guard !Task.isCancelled else { return }
                    self?.finish(.failure(NOWClientError.message("No recibimos tu ubicación. Comprueba los permisos e inténtalo de nuevo.")))
                }
                switch manager.authorizationStatus {
                case .authorizedAlways, .authorizedWhenInUse: manager.requestLocation()
                case .notDetermined: manager.requestWhenInUseAuthorization()
                case .denied, .restricted: finish(.failure(NOWClientError.message("La ubicación está desactivada. Puedes permitirla en Ajustes.")))
                @unknown default: finish(.failure(NOWClientError.message("No pudimos comprobar el permiso de ubicación.")))
                }
            }
        } onCancel: {
            Task { @MainActor [weak self] in self?.finish(.failure(CancellationError())) }
        }
    }
    func useDemoCampus() { coordinate = .init(latitude: 37.36, longitude: -5.985) }
    func clear() { coordinate = nil; manager.stopUpdatingLocation(); finish(.failure(CancellationError())) }
    private func finish(_ result: Result<Bool,Error>) {
        guard let continuation else { return }
        self.continuation = nil; timeoutTask?.cancel(); timeoutTask = nil
        continuation.resume(with: result)
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard continuation != nil, let coordinate = locations.last?.coordinate else { return }
        self.coordinate = coordinate; finish(.success(true))
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { finish(.failure(error)) }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse: if continuation != nil { manager.requestLocation() }
        case .denied, .restricted: coordinate = nil; finish(.failure(NOWClientError.message("La ubicación está desactivada. Puedes permitirla en Ajustes.")))
        default: break
        }
    }
}
