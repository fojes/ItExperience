document.addEventListener('DOMContentLoaded', () => {
  // Мобільне меню
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.navlinks');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.textContent = isOpen ? '✕' : '☰';
    });
  }

  // ===== Кабінет =====
  const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyanewtUk7UkG78CAVKZdfpF3AJkPiOgydHJ0_xu3jalOrDrQztgK9HaXGDLAD2drIzBg/exec";
  
  const loginSection = document.getElementById("login-section");
  const dashSection = document.getElementById("dashboard-section");
  if (!loginSection) return;

  const phoneForm = document.getElementById("phone-form");
  const setPassForm = document.getElementById("set-password-form");
  const loginForm = document.getElementById("login-form");
  const statusEl = document.getElementById("login-status");
  const backBtn = document.getElementById("back-btn");

  let currentPhone = "";

  function showStatus(msg, isError) {
    statusEl.textContent = msg || "";
    statusEl.className = "status-msg" + (isError ? " err" : "");
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  const MONTHS = ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень",
    "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"];

  function monthlyText(totals) {
    return (totals || [])
      .filter(t => t && typeof t.month === "string") // інший формат пропускаємо
      .map(t => MONTHS[Number(t.month.slice(5)) - 1] + ": " + t.attended)
      .join(", ");
  }

  function paymentClass(status) {
    const s = String(status || "").toLowerCase();
    if (/не ?оплач/.test(s) || s.includes("борг")) return "bad";
    if (s.includes("оплачено")) return "ok";
    if (s.includes("нагадати")) return "warn";
    return "";
  }

  function renderDashboard(data) {
    document.getElementById("student-name").textContent = data.student_name || "—";
    const container = document.getElementById("courses-container");
    container.innerHTML = "";

    (data.records || []).forEach((rec, idx) => {
      const attRows = (rec.attendance || []).map(r => `
        <tr>
          <td>${esc(r.date)}</td>
          <td><span class="badge ${r.status === "Пропуск" ? "miss" : ""}"${r.status === "Був" || r.status === "Пропуск" ? "" : ' style="background:transparent;color:var(--muted);"'}>${esc(r.status)}</span></td>
        </tr>
      `).join("") || '<tr><td colspan="2" style="color:var(--muted);">Немає записів.</td></tr>';

      const card = document.createElement("div");
      card.className = "card course-card";
      card.style.marginBottom = "20px";
      card.innerHTML = `
        <div class="course-head">
          <div>
            <div class="eyebrow">${esc(rec.course || rec.sheet_name)}${(data.records || []).some(x => x.student_name !== rec.student_name) ? ", " + esc(rec.student_name) : ""}</div>
            <h2 style="margin:4px 0 0;font-size:22px;">${esc(rec.location || "—")}</h2>
          </div>
          <div class="pay-badge ${paymentClass(rec.payment_status)}">${esc(rec.payment_status || "—")}</div>
        </div>
        <div class="grid3" style="margin:16px 0;">
          <div>
            <div class="eyebrow">Статус</div>
            <div class="stat-num" style="font-size:20px;">${esc(rec.active_status || "—")}</div>
          </div>
          <div>
            <div class="eyebrow">Відвідано</div>
            <div class="stat-num" style="font-size:20px;">${esc(rec.attended_total ?? 0)}</div>
          </div>
          <div>
            <div class="eyebrow">Оплачено</div>
            <div class="stat-num" style="font-size:20px;">${esc(rec.paid_total ?? "—")}</div>
          </div>
        </div>
        <div style="margin-bottom:16px;">
          <div class="eyebrow">Відвідано за місяцями</div>
          <div>${esc(monthlyText(rec.monthly_totals) || "—")}</div>
        </div>
        <details ${idx === 0 ? "open" : ""}>
          <summary style="cursor:pointer;font-weight:600;margin-bottom:10px;">Відвідуваність за датами</summary>
          <div class="tbl-wrap">
            <table>
              <thead><tr><th>Дата</th><th>Статус</th></tr></thead>
              <tbody>${attRows}</tbody>
            </table>
          </div>
        </details>
      `;
      container.appendChild(card);
    });

    loginSection.classList.add("hidden");
    dashSection.classList.remove("hidden");
  }

  // Крок 1 — перевірка телефону
  phoneForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = document.getElementById("phone").value.trim();
    currentPhone = phone;
    const btn = document.getElementById("phone-btn");
    btn.disabled = true;
    showStatus("");

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "checkPhone", phone })
      });
      const data = await res.json();

      if (!data.ok) {
        showStatus(data.error || "Помилка", true);
        return;
      }

      phoneForm.classList.add("hidden");
      backBtn.classList.remove("hidden");

      if (data.needSetPassword) {
        setPassForm.classList.remove("hidden");
        loginForm.classList.add("hidden");
      } else {
        loginForm.classList.remove("hidden");
        setPassForm.classList.add("hidden");
      }
    } catch (err) {
      console.error(err);
      showStatus("Помилка з'єднання: " + err.message, true);
    } finally {
      btn.disabled = false;
    }
  });

  // Крок 2а — створення пароля
  setPassForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("access-code").value.trim();
    const p1 = document.getElementById("new-password").value.trim();
    const p2 = document.getElementById("new-password2").value.trim();
    if (p1 !== p2) {
      showStatus("Паролі не збігаються", true);
      return;
    }
    if (p1.length < 6) {
      showStatus("Пароль має бути не коротший 6 символів", true);
      return;
    }

    const btn = document.getElementById("set-pass-btn");
    btn.disabled = true;
    showStatus("");

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "setPassword", phone: currentPhone, password: p1, code })
      });
      const data = await res.json();
      if (data.ok) {
        renderDashboard(data);
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        setPassForm.reset();
        loginForm.reset();
      } else {
        showStatus(data.error || "Не вдалося створити пароль", true);
      }
    } catch (err) {
      console.error(err);
      showStatus("Помилка з'єднання: " + err.message, true);
    } finally {
      btn.disabled = false;
    }
  });

  // Крок 2б — звичайний вхід
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = document.getElementById("password").value.trim();
    const btn = document.getElementById("login-btn");
    btn.disabled = true;
    showStatus("");

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "login", phone: currentPhone, password })
      });
      const data = await res.json();
      if (data.ok) {
        renderDashboard(data);
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        setPassForm.reset();
        loginForm.reset();
      } else {
        showStatus(data.error || "Невірний пароль", true);
      }
    } catch (err) {
      console.error(err);
      showStatus("Помилка з'єднання: " + err.message, true);
    } finally {
      btn.disabled = false;
    }
  });

  // Назад до телефону
  backBtn.addEventListener("click", () => {
    setPassForm.classList.add("hidden");
    loginForm.classList.add("hidden");
    phoneForm.classList.remove("hidden");
    backBtn.classList.add("hidden");
    showStatus("");
    setPassForm.reset();
    loginForm.reset();
  });

  // Вийти
  document.getElementById("logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem("itexp_journal");
    dashSection.classList.add("hidden");
    loginSection.classList.remove("hidden");
    phoneForm.classList.remove("hidden");
    setPassForm.classList.add("hidden");
    loginForm.classList.add("hidden");
    backBtn.classList.add("hidden");
    phoneForm.reset();
    setPassForm.reset();
    loginForm.reset();
    currentPhone = "";
    showStatus("");
    document.getElementById("courses-container").innerHTML = "";
  });

  // Авто-вхід
  const saved = sessionStorage.getItem("itexp_journal");
  if (saved) {
    try { renderDashboard(JSON.parse(saved)); } catch (e) { sessionStorage.removeItem("itexp_journal"); }
  }
});
