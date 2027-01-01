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
  const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwnY_XDW0CtS9PV_LXyDq-Gjt6ni7YUQNABupPs5evYXPmci2_aoevTzpBiM5Q-D8z_8w/exec";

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

  function paymentClass(status) {
    const s = String(status || "").toLowerCase();
    if (s.includes("оплачено")) return "ok";
    if (s.includes("нагадати")) return "warn";
    if (s.includes("борг")) return "bad";
    return "";
  }

  function renderDashboard(data) {
    document.getElementById("student-name").textContent = data.student_name || "—";
    const container = document.getElementById("courses-container");
    container.innerHTML = "";

    (data.records || []).forEach((rec, idx) => {
      const attRows = (rec.attendance || []).map(r => `
        <tr>
          <td>${r.date}</td>
          <td><span class="badge ${r.status === "Пропуск" ? "miss" : ""}">${r.status}</span></td>
        </tr>
      `).join("") || '<tr><td colspan="2" style="color:var(--muted);">Немає записів.</td></tr>';

      const card = document.createElement("div");
      card.className = "card course-card";
      card.style.marginBottom = "20px";
      card.innerHTML = `
        <div class="course-head">
          <div>
            <div class="eyebrow">${rec.course || rec.sheet_name}</div>
            <h2 style="margin:4px 0 0;font-size:22px;">${rec.location || "—"}</h2>
          </div>
          <div class="pay-badge ${paymentClass(rec.payment_status)}">${rec.payment_status || "—"}</div>
        </div>
        <div class="grid3" style="margin:16px 0;">
          <div>
            <div class="eyebrow">Статус</div>
            <div class="stat-num" style="font-size:20px;">${rec.active_status || "—"}</div>
          </div>
          <div class="course-stats">
  <span>Відвідано: ${record.attended_total ?? "—"}</span>
  <span>Оплачено: ${record.paid_total ?? "—"}</span>
</div>
          <div>
            <div class="eyebrow">Відвідано</div>
            <div class="stat-num" style="font-size:20px;">${rec.attended_total ?? 0}</div>
          </div>
          <div>
            <div class="eyebrow">Місячні</div>
            <div class="stat-num" style="font-size:18px;">${(rec.monthly_totals || []).join(" · ") || "—"}</div>
          </div>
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
        document.getElementById("set-student-name").textContent = data.student_name;
        setPassForm.classList.remove("hidden");
        loginForm.classList.add("hidden");
      } else {
        document.getElementById("login-student-name").textContent = data.student_name;
        loginForm.classList.remove("hidden");
        setPassForm.classList.add("hidden");
      }
    } catch (err) {
      showStatus("Помилка з'єднання", true);
    } finally {
      btn.disabled = false;
    }
  });

  // Крок 2а — створення пароля
  setPassForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p1 = document.getElementById("new-password").value;
    const p2 = document.getElementById("new-password2").value;
    if (p1 !== p2) {
      showStatus("Паролі не збігаються", true);
      return;
    }
    if (p1.length < 4) {
      showStatus("Пароль має бути не коротший 4 символів", true);
      return;
    }

    const btn = document.getElementById("set-pass-btn");
    btn.disabled = true;
    showStatus("");

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "setPassword", phone: currentPhone, password: p1 })
      });
      const data = await res.json();
      if (data.ok) {
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        renderDashboard(data);
      } else {
        showStatus(data.error || "Не вдалося створити пароль", true);
      }
    } catch (err) {
      showStatus("Помилка з'єднання", true);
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
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        renderDashboard(data);
      } else {
        showStatus(data.error || "Невірний пароль", true);
      }
    } catch (err) {
      showStatus("Помилка з'єднання", true);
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
    document.getElementById("password").value = "";
    document.getElementById("new-password").value = "";
    document.getElementById("new-password2").value = "";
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
  });

  // Авто-вхід
  const saved = sessionStorage.getItem("itexp_journal");
  if (saved) {
    try { renderDashboard(JSON.parse(saved)); } catch (e) {}
  }
});
