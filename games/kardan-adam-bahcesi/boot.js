/* Kardan Adam Bahçesi — Unity WebGL başlatıcı (satır içi script yok: CSP).
   Özgün derlemenin index.html'indeki betikten uyarlandı; tam ekran düğmesi ve hata ayıklama paneli
   site çerçevesinde gereksiz olduğu için çıkarıldı (hub kendi tam ekranını sağlar). */
/* global createUnityInstance */
"use strict";
(function () {
    const canvas = document.getElementById("unity-canvas");
    const loader = document.getElementById("loader");
    const fill = document.getElementById("progress-fill");
    const ball = document.getElementById("progress-ball");
    const text = document.getElementById("progress-text");
    const errorBox = document.getElementById("error-box");
    const build = "Build/kardan-adam-bahcesi";

    function showError(message) {
        errorBox.hidden = false;
        const line = document.createElement("div");
        line.textContent = message;
        errorBox.appendChild(line);
    }

    window.addEventListener("unhandledrejection", function (e) {
        const reason = String(e.reason && (e.reason.message || e.reason.name || e.reason));
        // Fare kilidi (pointer lock) reddi normaldir: kullanıcı Esc'ye basınca olur
        if (reason.toLowerCase().indexOf("pointer") >= 0) return;
        console.error(reason);
    });

    const isTouchOnly = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
    if (isTouchOnly) {
        document.body.classList.add("touch");
        // Uzun basma menüsü ve çift dokunma yakınlaştırması ekran düğmelerini bozar
        document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        document.addEventListener("dblclick", function (e) { e.preventDefault(); }, { passive: false });
    }

    // Klavye odağı hep oyunda kalsın (iframe içinde WASD için)
    canvas.addEventListener("mousedown", function () { canvas.focus(); });
    document.addEventListener("pointerdown", function () { canvas.focus(); });
    window.addEventListener("keydown", function (e) {
        if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.key) >= 0 && document.activeElement === canvas) {
            e.preventDefault();
        }
    });

    if (typeof createUnityInstance !== "function") {
        showError("Oyun dosyaları yüklenemedi. Sayfayı yenileyip tekrar dene.");
        return;
    }

    createUnityInstance(canvas, {
        dataUrl: build + ".data.unityweb",
        frameworkUrl: build + ".framework.js.unityweb",
        codeUrl: build + ".wasm.unityweb",
        streamingAssetsUrl: "StreamingAssets",
        companyName: "DefaultCompany",
        productName: "Kardan Adam Bahçesi",
        productVersion: "0.1.0",
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, isTouchOnly ? 1.25 : 1.5),
        showBanner: function (msg, type) { if (type === "error") showError(msg); else console.warn(msg); }
    }, function (oran) {
        const pct = Math.round(oran * 100);
        fill.style.width = pct + "%";
        ball.style.left = "calc(" + pct + "% - 14px)";
        text.textContent = (pct < 100 ? "Kar yağıyor... %" : "Kardan adamlar hazırlanıyor... %") + pct;
    }).then(function (instance) {
        window.unityInstance = instance;
        loader.classList.add("done");
        setTimeout(function () { loader.remove(); }, 700);
        canvas.focus();
    }).catch(function (err) {
        console.error(err);
        showError("Oyun bu tarayıcıda açılamadı (WebGL gerekli).");
    });
})();
