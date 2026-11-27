// Copy-to-clipboard for the "try it" card at the bottom of every page.
// No dependencies, no tracking: one listener per card, progressive enhancement only.
(function () {
  function selectCode(code) {
    var range = document.createRange();
    range.selectNodeContents(code);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  async function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        return legacyCopy(text);
      }
    }
    return legacyCopy(text);
  }

  document.querySelectorAll(".cta-cmd").forEach(function (box) {
    var code = box.querySelector("code");
    var btn = box.querySelector("button");
    if (!code || !btn) return;
    var idleLabel = btn.textContent;
    var doneLabel = btn.getAttribute("data-copied") || "Copied";
    var selectLabel = btn.getAttribute("data-select") || "Ctrl+C";
    var timer = null;

    // Clicking the command itself selects it, so Ctrl+C always works.
    code.addEventListener("click", function () {
      selectCode(code);
    });

    function flash(label) {
      btn.textContent = label;
      btn.setAttribute("data-done", "1");
      clearTimeout(timer);
      timer = setTimeout(function () {
        btn.textContent = idleLabel;
        btn.removeAttribute("data-done");
      }, 1800);
    }

    btn.addEventListener("click", function () {
      copy(code.textContent.trim()).then(function (ok) {
        if (ok) {
          flash(doneLabel);
          return;
        }
        // Clipboard blocked (no permission, insecure context): select it instead.
        selectCode(code);
        flash(selectLabel);
      });
    });
  });
})();
