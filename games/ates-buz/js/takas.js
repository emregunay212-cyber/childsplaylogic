// Ateş & Buz — onaylı karakter takası arayüzü (yalnız online mod).
// Akış: "Karakter değiştir" → karşı tarafa soru gider → Evet derse iki oyuncunun karakteri yer değiştirir,
// Hayır derse ya da yanıt gelmezse hiçbir şey değişmez. Durumun tek kaynağı veritabanıdır (network.js:
// `ab/swapReq` istek, `ab/guestEl` eşleşme); bu dosya yalnız gösterir ve düğmeleri bağlar.
// Oyun durmaz: soru ekranı kaplamaz, oyuncular yanıt beklerken oynamayı sürdürür.
import {
    getMyRole,
    getMyElement,
    getOpponentName,
    requestSwap,
    answerSwap,
    clearSwapRequest,
    setOnElementsChanged,
    setOnSwapRequestChanged,
} from "./network.js?v=5";

const NAMES = { fire: "Ateş", water: "Buz" };
const ANSWER_WAIT_MS = 20000;   // isteyen bu kadar bekler, sonra isteğini geri çeker
const ASK_SHOW_MS = 25000;      // soru en çok bu kadar açık kalır (isteyen koptuysa takılı kalmasın)
const COOLDOWN_MS = 5000;       // ret/yanıtsızlıktan sonra yeniden isteme arası (soru yağmuru olmasın)
const TOAST_MS = 3500;

let built = false;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

export function setupSwapUI({ onSwapped } = {}) {
    if (built) return;
    built = true;

    const bar = el("div", "ab-takas");
    const me = el("span", "ab-takas-ben");
    const swapBtn = el("button", "ab-takas-btn", "Karakter değiştir");
    swapBtn.type = "button";
    bar.append(me, swapBtn);

    const ask = el("div", "ab-takas-soru");
    ask.setAttribute("role", "alertdialog");
    ask.setAttribute("aria-labelledby", "ab-takas-soru-metin");
    ask.hidden = true;
    const askText = el("p", "ab-takas-soru-metin");
    askText.id = "ab-takas-soru-metin";
    const yesBtn = el("button", "ab-takas-evet", "Evet");
    const noBtn = el("button", "ab-takas-hayir", "Hayır");
    yesBtn.type = "button";
    noBtn.type = "button";
    const askButtons = el("div", "ab-takas-soru-dugmeler");
    askButtons.append(yesBtn, noBtn);
    ask.append(askText, askButtons);

    const toast = el("div", "ab-takas-bildirim");
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.hidden = true;

    document.body.append(bar, ask, toast);

    let waiting = false;        // benim isteğim yanıt bekliyor
    let cooldownUntil = 0;
    let waitTimer = null;
    let askTimer = null;
    let toastTimer = null;
    let cooldownTimer = null;

    function showToast(text) {
        toast.textContent = text;
        toast.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { toast.hidden = true; }, TOAST_MS);
    }

    function renderMe() {
        const mine = getMyElement();
        me.textContent = "Sen: " + NAMES[mine];
        me.dataset.el = mine;
    }

    function renderButton() {
        const cooling = Date.now() < cooldownUntil;
        swapBtn.disabled = waiting || cooling || !ask.hidden;
        swapBtn.textContent = waiting ? "Yanıt bekleniyor…" : "Karakter değiştir";
    }

    function startCooldown() {
        cooldownUntil = Date.now() + COOLDOWN_MS;
        clearTimeout(cooldownTimer);
        cooldownTimer = setTimeout(renderButton, COOLDOWN_MS + 50);
    }

    function stopWaiting() {
        waiting = false;
        clearTimeout(waitTimer);
        waitTimer = null;
    }

    function hideAsk() {
        ask.hidden = true;
        clearTimeout(askTimer);
        askTimer = null;
    }

    // Tıklanan düğmede odak kalmasın: Boşluk/Enter oyun tuşu sanılırken düğmeyi yeniden tetiklemesin.
    function release(button) {
        button.blur();
        try { window.focus(); } catch (e) { /* odak alınamazsa oyun yine çalışır */ }
    }

    swapBtn.addEventListener("click", () => {
        release(swapBtn);
        if (swapBtn.disabled) return;
        if (!requestSwap()) return;
        waiting = true;
        renderButton();
        clearTimeout(waitTimer);
        waitTimer = setTimeout(() => {
            if (!waiting) return;
            stopWaiting();
            clearSwapRequest();
            startCooldown();
            renderButton();
            showToast(getOpponentName() + " yanıt vermedi.");
        }, ANSWER_WAIT_MS);
    });

    yesBtn.addEventListener("click", () => {
        release(yesBtn);
        answerSwap(true);
        hideAsk();
        renderButton();
    });

    noBtn.addEventListener("click", () => {
        release(noBtn);
        answerSwap(false);
        hideAsk();
        renderButton();
    });

    setOnSwapRequestChanged((req) => {
        const myRole = getMyRole();

        if (!req) {                         // istek kalktı: onay (eşleşme ayrıca gelir), geri çekme ya da zaman aşımı
            hideAsk();
            renderButton();
            return;
        }

        if (req.by === myRole) {
            if (req.st === "no") {          // karşı taraf kabul etmedi
                const wasWaiting = waiting;
                stopWaiting();
                clearSwapRequest();
                startCooldown();
                if (wasWaiting) showToast(getOpponentName() + " karakter değiştirmek istemedi.");
            } else {
                waiting = true;             // sayfa yenilendiyse de bekleme durumunu göster
            }
            renderButton();
            return;
        }

        // Karşı tarafın isteği
        if (req.st !== "ask") { hideAsk(); renderButton(); return; }
        if (waiting) stopWaiting();         // iki taraf aynı anda istedi: son yazılan istek geçerli
        const mine = getMyElement();
        const next = mine === "fire" ? "water" : "fire";
        askText.textContent = getOpponentName() + " karakter değiştirmek istiyor. Sen " + NAMES[next]
            + " olacaksın. Kabul ediyor musun?";
        ask.hidden = false;
        clearTimeout(askTimer);
        askTimer = setTimeout(() => { hideAsk(); renderButton(); }, ASK_SHOW_MS);
        renderButton();
    });

    setOnElementsChanged((mine) => {
        stopWaiting();
        hideAsk();
        renderMe();
        renderButton();
        showToast("Karakterler değişti! Artık " + NAMES[mine] + " sensin.");
        if (onSwapped) onSwapped(mine);
    });

    renderMe();
    renderButton();
}
