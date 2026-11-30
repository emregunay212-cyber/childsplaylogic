/* OYUN: Kardan Adam Bahçesi — kar topu yuvarla, kardan adamını kur ve süsle (Unity WebGL, 3D)
   Bağımsız Unity WebGL derlemesi (games/kardan-adam-bahcesi/index.html), iframe ile gömülür.
   Unity kaynak projesi depoda değil; derleme github.com/Halilibrahimeris/kardan-adam-bahcesi'den alındı
   (games/kardan-adam-bahcesi/KAYNAK.md). Yıldız vermez (kilitsiz). */

const KardanAdamBahcesi = (() => {
    const id = 'kardan-adam-bahcesi';
    const levels = [{}];
    let iframe = null, container = null;
    function clear(el) { if (el) while (el.firstChild) el.removeChild(el.firstChild); }
    function focusGame() { try { iframe.contentWindow.focus(); } catch (e) {} }
    function init(gameArea) {
        container = gameArea;
        clear(gameArea);
        iframe = document.createElement('iframe');
        iframe.src = 'games/kardan-adam-bahcesi/index.html';
        iframe.className = 'kab-iframe';
        iframe.title = 'Kardan Adam Bahçesi';
        iframe.setAttribute('allow', 'fullscreen; autoplay');
        iframe.setAttribute('tabindex', '0');
        gameArea.appendChild(iframe);
        // WASD ve fare oyuna gitsin: iframe yüklenince ve tıklanınca odak içeri.
        iframe.addEventListener('load', focusGame);
        iframe.addEventListener('click', focusGame);
    }
    function destroy() {
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
        iframe = null; clear(container); container = null;
    }
    return { id, levels, init, destroy };
})();
