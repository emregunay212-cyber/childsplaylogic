// Ateş & Buz Network Katmanı — parent bilnetoyun Firebase instance üzerinden online 2 oyuncu senkronu
// Başlangıçta Host = fireboy (ateş), Guest = watergirl (buz). Fizik host-otoriter: host iki karakteri de
// simüle eder, misafir yalnız tuşlarını yollar. Karakter takası (`ab/guestEl` + `ab/swapReq`): bir taraf
// ister, karşı taraf onaylarsa misafirin yönettiği karakter değişir (host kalanını yönetir).

let myRole = null;       // 'host' | 'guest'
let lobbyId = null;
let abRef = null;        // firebase.database().ref('lobbies/<id>/ab')
let opponentName = 'Rakip';

let onRemotePlayer = null;
let onRemoteButtons = null;
let onRemoteDiamonds = null;
let onRemoteDoors = null;
let onLevelChanged = null;
let onRemoteDeath = null;
let onOpponentLeft = null;
let onOpponentReturned = null;
let onRemoteButtonsArray = null;
let onRemoteLeversArray = null;
let onRemoteCubesArray = null;
let onHostState = null;
let onGuestInput = null;

// Karakter takası: misafirin yönettiği element ('water' varsayılan); host diğerini yönetir.
let guestElement = 'water';
let swapRequest = null;          // { by: 'host'|'guest', st: 'ask'|'no' } | null
let onElementsChanged = null;
let onSwapRequestChanged = null;

let remoteListenerRefs = [];
let presenceRef = null;
let oppGoneTimer = null;
let cleanupBound = false;

// Rakip presence'ı kaybolunca hemen "ayrıldı" deme — bu kadar süre yokluğunu bekle.
// Kısa ağ kesintilerinde (mobil/wifi blip, sekme throttle) Firebase onDisconnect
// presence'ı bir an siler; bu pencerede yanlış "bağlantı koptu" göstermeyi engeller.
const OPPONENT_GRACE_MS = 6000;

function parseURLParams() {
    const params = new URLSearchParams(window.location.search);
    return {
        role: params.get('role'),
        lobbyId: params.get('lobbyId'),
        opponentName: params.get('name') || 'Rakip',
    };
}

function initNetwork() {
    const params = parseURLParams();
    if (!params.role || !params.lobbyId) {
        console.log('[AB Network] URL params yok — offline mod');
        return false;
    }

    myRole = params.role;
    lobbyId = params.lobbyId;
    opponentName = params.opponentName;

    // Parent'ın Firebase instance'ına eriş
    const parentWin = window.parent;
    if (!parentWin || !parentWin.firebase) {
        console.warn('[AB Network] Parent Firebase bulunamadı — offline mod');
        return false;
    }

    try {
        // db script-scope const, window'a attach değil. Doğrudan firebase.database() kullan.
        const parentDb = parentWin.firebase.database();
        abRef = parentDb.ref('lobbies/' + lobbyId + '/ab');
    } catch (err) {
        console.error('[AB Network] Firebase ref hatası:', err);
        return false;
    }

    // Başlangıç state'i (sadece host yazar)
    if (myRole === 'host') {
        abRef.child('level').set(1);
        abRef.child('started').set(true);
        // Yeni oyun: önceki oturumdan kalmış yanıtsız takas isteği soru olarak açılmasın.
        abRef.child('swapReq').remove();
    }

    // Karakter takası: kim hangi karakteri yönetiyor + bekleyen istek. Tek doğruluk kaynağı
    // veritabanıdır; iki taraf da buradan okur (yeniden bağlanan taraf güncel eşleşmeyi alır).
    const guestElListener = abRef.child('guestEl').on('value', snap => {
        const v = snap.val() === 'fire' ? 'fire' : 'water';
        if (v === guestElement) return;
        guestElement = v;
        if (onElementsChanged) onElementsChanged(getMyElement());
    });
    remoteListenerRefs.push({ ref: abRef.child('guestEl'), listener: guestElListener });

    const swapReqListener = abRef.child('swapReq').on('value', snap => {
        const v = snap.val();
        const valid = v && (v.by === 'host' || v.by === 'guest') && (v.st === 'ask' || v.st === 'no');
        swapRequest = valid ? { by: v.by, st: v.st } : null;
        if (onSwapRequestChanged) onSwapRequestChanged(swapRequest);
    });
    remoteListenerRefs.push({ ref: abRef.child('swapReq'), listener: swapReqListener });

    // NOT: Eski oyuncu-bazlı senkron kanalları (iceState/fireState, buttons, diamondsCollected,
    // doors, level, *Death, buttonsArray, leversArray, cubesArray) KALDIRILDI — game.js artık
    // yalnızca host-otoriter modeli kullanıyor (hostState + guestInput). O dinleyiciler hiçbir
    // callback'e bağlı olmadığından boşa Firebase aboneliği oluşturuyordu.

    // Host-authoritative: host tam state yazar, guest okur
    if (myRole === 'guest') {
        const hostStateListener = abRef.child('hostState').on('value', snap => {
            const v = snap.val();
            if (v && onHostState) onHostState(v);
        });
        remoteListenerRefs.push({ ref: abRef.child('hostState'), listener: hostStateListener });
    }

    // Guest input: host guest'ten input alır
    if (myRole === 'host') {
        const guestInputListener = abRef.child('guestInput').on('value', snap => {
            const v = snap.val();
            if (v && onGuestInput) onGuestInput(v);
        });
        remoteListenerRefs.push({ ref: abRef.child('guestInput'), listener: guestInputListener });
    }

    // Presence: bağlantı her kurulduğunda (ilk açılış + HER yeniden bağlanma) kendi
    // varlığını yaz ve onDisconnect'i yeniden kur. Tek-sefer set() yetmiyordu: kısa bir
    // ağ kesintisinde Firebase onDisconnect'i tetikleyip presence'ı siliyor, istemci
    // yeniden bağlanıyor ama presence bir daha yazılmadığından rakip bizi kalıcı olarak
    // "ayrıldı" görüyordu. .info/connected ile her reconnect'te yeniden arm ediyoruz.
    presenceRef = abRef.child('presence/' + myRole);
    try {
        const connectedRef = parentWin.firebase.database().ref('.info/connected');
        const connectedListener = connectedRef.on('value', snap => {
            if (snap.val() === true && presenceRef) {
                presenceRef.onDisconnect().remove();
                presenceRef.set(true);
            }
        });
        remoteListenerRefs.push({ ref: connectedRef, listener: connectedListener });
    } catch (e) {
        // .info/connected erişilemezse en azından bir kez yaz
        presenceRef.set(true);
        presenceRef.onDisconnect().remove();
    }

    // Rakibin presence'ını dinle; kaybolursa onOpponentLeft'i çağır.
    // opponentEverSeen: ilk null'u (rakip henüz bağlanmadı) gerçek ayrılıştan ayırır.
    // GRACE: presence kısa kesintilerde de bir an silinebildiğinden hemen "ayrıldı" deme —
    // OPPONENT_GRACE_MS bekle; bu sürede geri gelirse timer'ı iptal et (yanlış-pozitif fix).
    const opponentRole = myRole === 'host' ? 'guest' : 'host';
    let opponentEverSeen = false;
    let oppDeclaredLeft = false;
    const oppPresenceListener = abRef.child('presence/' + opponentRole).on('value', snap => {
        if (snap.val()) {
            opponentEverSeen = true;
            if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
            if (oppDeclaredLeft) {
                // Rakip grace sonrası "ayrıldı" denmişti ama geri geldi → ekranı kaldır, devam et.
                oppDeclaredLeft = false;
                if (onOpponentReturned) onOpponentReturned();
            }
        } else if (opponentEverSeen && !oppGoneTimer) {
            oppGoneTimer = setTimeout(() => {
                oppGoneTimer = null;
                oppDeclaredLeft = true;
                if (onOpponentLeft) onOpponentLeft();
            }, OPPONENT_GRACE_MS);
        }
    });
    remoteListenerRefs.push({ ref: abRef.child('presence/' + opponentRole), listener: oppPresenceListener });

    // İframe DOM'dan kaldırıldığında (oyundan çıkış) kendini temizle: presence'ı sil,
    // grace timer'ı durdur ve TÜM Firebase dinleyicilerini kapat. disconnectNetwork
    // başka yerden çağrılmıyordu (parent→iframe köprüsü yok), bu yüzden parent'ın
    // Firebase'ine kayıtlı dinleyiciler her oyun sonrası sızıyordu. pagehide iframe
    // kaldırılırken senkron tetiklenir; disconnectNetwork idempotent (çift çağrı güvenli).
    if (!cleanupBound) {
        cleanupBound = true;
        window.addEventListener('pagehide', disconnectNetwork);
    }

    console.log('[AB Network] Bağlandı, rol:', myRole, 'lobby:', lobbyId);
    return true;
}

function getMyRole() { return myRole; }
function getOpponentName() { return opponentName; }
function isOnline() { return abRef !== null; }

// ── Karakter takası ──────────────────────────────────────────
function otherElement(el) { return el === 'fire' ? 'water' : 'fire'; }
function getGuestElement() { return guestElement; }
function getMyElement() { return myRole === 'guest' ? guestElement : otherElement(guestElement); }

// Takas iste. Bekleyen bir soru varken (kimin olursa olsun) yenisi gönderilmez.
function requestSwap() {
    if (!abRef) return false;
    if (swapRequest && swapRequest.st === 'ask') return false;
    abRef.child('swapReq').set({ by: myRole, st: 'ask', t: Date.now() });
    return true;
}

// Karşı tarafın isteğini yanıtla. Onay: eşleşme ve isteğin silinmesi TEK yazımda (yarım durum kalmaz).
function answerSwap(accept) {
    if (!abRef || !swapRequest || swapRequest.st !== 'ask' || swapRequest.by === myRole) return false;
    if (accept) {
        abRef.update({ guestEl: otherElement(guestElement), swapReq: null });
    } else {
        abRef.child('swapReq').set({ by: swapRequest.by, st: 'no', t: Date.now() });
    }
    return true;
}

function clearSwapRequest() {
    if (abRef) abRef.child('swapReq').remove();
}

// Throttle: ağa sadece N ms'de bir gönder (30Hz ~= 33ms)
let lastPlayerBroadcast = 0;
const PLAYER_BROADCAST_MS = 33;

function broadcastPlayer(player) {
    if (!abRef) return;
    const now = Date.now();
    if (now - lastPlayerBroadcast < PLAYER_BROADCAST_MS) return;
    lastPlayerBroadcast = now;

    const field = myRole === 'host' ? 'fireState' : 'iceState';
    abRef.child(field).set({
        x: Math.round(player.position.x),
        y: Math.round(player.position.y),
        vx: Math.round(player.velocity.x * 10) / 10,
        vy: Math.round(player.velocity.y * 10) / 10,
        onBlock: player.isOnBlock ? 1 : 0,
        died: player.died ? 1 : 0,
        anim: player.currentAnimation || 'idle',
        t: now,
    });
}

function broadcastDeath() {
    if (!abRef) return;
    const field = myRole === 'host' ? 'fireStateDeath' : 'iceStateDeath';
    abRef.child(field).set({ t: Date.now() });
}

function broadcastButtonState(buttonIdx, pressed) {
    if (!abRef) return;
    abRef.child('buttons/' + buttonIdx).set(pressed ? 1 : 0);
}

function broadcastDiamondCollected(idx) {
    if (!abRef) return;
    abRef.child('diamondsCollected/' + idx).set(1);
}

function broadcastDoorState(element, atDoor) {
    if (!abRef) return;
    abRef.child('doors/' + element).set(atDoor ? 1 : 0);
}

function broadcastLevel(level) {
    if (!abRef || myRole !== 'host') return;
    abRef.child('level').set(level);
}

// Throttled paylaşılan durum broadcast'leri
let lastButtonsBroadcast = 0;
let lastLeversBroadcast = 0;
let lastCubesBroadcast = 0;
const BUTTONS_BROADCAST_MS = 50;   // 20Hz
const LEVERS_BROADCAST_MS = 50;    // 20Hz
const CUBES_BROADCAST_MS = 33;     // 30Hz

function broadcastButtonsArray(states) {
    if (!abRef) return;
    const now = Date.now();
    if (now - lastButtonsBroadcast < BUTTONS_BROADCAST_MS) return;
    lastButtonsBroadcast = now;
    abRef.child('buttonsArray').set(states);
}

function broadcastLeversArray(angles) {
    if (!abRef) return;
    const now = Date.now();
    if (now - lastLeversBroadcast < LEVERS_BROADCAST_MS) return;
    lastLeversBroadcast = now;
    // Float'ları kısalt (3 ondalık)
    const rounded = angles.map(a => Math.round(a * 1000) / 1000);
    abRef.child('leversArray').set(rounded);
}

function broadcastCubesArray(states) {
    if (!abRef || myRole !== 'host') return;
    const now = Date.now();
    if (now - lastCubesBroadcast < CUBES_BROADCAST_MS) return;
    lastCubesBroadcast = now;
    // Yuvarla
    const rounded = states.map(s => ({
        x: Math.round(s.x),
        y: Math.round(s.y),
        vx: Math.round(s.vx * 10) / 10,
        vy: Math.round(s.vy * 10) / 10,
    }));
    abRef.child('cubesArray').set(rounded);
}

// Host-authoritative: host tüm state'i tek obje olarak yazar
// 30Hz yeterli (Firebase bandwidth sınırı); 60Hz'de throttle + gecikme oluyor
let lastFullStateBroadcast = 0;
const FULL_STATE_BROADCAST_MS = 33;  // 30Hz

function broadcastFullState(state) {
    if (!abRef || myRole !== 'host') return;
    const now = Date.now();
    if (now - lastFullStateBroadcast < FULL_STATE_BROADCAST_MS) return;
    lastFullStateBroadcast = now;
    abRef.child('hostState').set(state);
}

// Guest input: guest kendi keys.pressed durumunu host'a gönderir
let lastInputBroadcast = 0;
const INPUT_BROADCAST_MS = 50;  // 20Hz — Firebase RTDB throttle sınırı için güvenli

function broadcastGuestInput(keys) {
    if (!abRef || myRole !== 'guest') return;
    const now = Date.now();
    if (now - lastInputBroadcast < INPUT_BROADCAST_MS) return;
    lastInputBroadcast = now;
    abRef.child('guestInput').set({
        left: keys.left ? 1 : 0,
        right: keys.right ? 1 : 0,
        up: keys.up ? 1 : 0,
    });
}

function clearLevelState() {
    if (!abRef) return;
    abRef.child('buttons').remove();
    abRef.child('diamondsCollected').remove();
    abRef.child('doors').remove();
}

function disconnectNetwork() {
    if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
    if (presenceRef) { try { presenceRef.onDisconnect().cancel(); presenceRef.remove(); } catch (e) {} presenceRef = null; }
    for (const { ref, listener } of remoteListenerRefs) {
        try { ref.off('value', listener); } catch (e) {}
    }
    remoteListenerRefs = [];
    abRef = null;
}

// Callback setters
function setOnRemotePlayer(fn) { onRemotePlayer = fn; }
function setOnRemoteButtons(fn) { onRemoteButtons = fn; }
function setOnRemoteDiamonds(fn) { onRemoteDiamonds = fn; }
function setOnRemoteDoors(fn) { onRemoteDoors = fn; }
function setOnLevelChanged(fn) { onLevelChanged = fn; }
function setOnRemoteDeath(fn) { onRemoteDeath = fn; }
function setOnRemoteButtonsArray(fn) { onRemoteButtonsArray = fn; }
function setOnRemoteLeversArray(fn) { onRemoteLeversArray = fn; }
function setOnRemoteCubesArray(fn) { onRemoteCubesArray = fn; }
function setOnHostState(fn) { onHostState = fn; }
function setOnGuestInput(fn) { onGuestInput = fn; }
function setOnOpponentLeft(fn) { onOpponentLeft = fn; }
function setOnOpponentReturned(fn) { onOpponentReturned = fn; }
function setOnElementsChanged(fn) { onElementsChanged = fn; }
function setOnSwapRequestChanged(fn) { onSwapRequestChanged = fn; }

export {
    initNetwork,
    getMyRole,
    getOpponentName,
    isOnline,
    broadcastPlayer,
    broadcastDeath,
    broadcastButtonState,
    broadcastButtonsArray,
    broadcastLeversArray,
    broadcastCubesArray,
    broadcastFullState,
    broadcastGuestInput,
    broadcastDiamondCollected,
    broadcastDoorState,
    broadcastLevel,
    clearLevelState,
    disconnectNetwork,
    setOnRemotePlayer,
    setOnRemoteButtons,
    setOnRemoteDiamonds,
    setOnRemoteDoors,
    setOnLevelChanged,
    setOnRemoteDeath,
    setOnRemoteButtonsArray,
    setOnRemoteLeversArray,
    setOnRemoteCubesArray,
    setOnHostState,
    setOnGuestInput,
    setOnOpponentLeft,
    setOnOpponentReturned,
    getGuestElement,
    getMyElement,
    requestSwap,
    answerSwap,
    clearSwapRequest,
    setOnElementsChanged,
    setOnSwapRequestChanged,
};
