document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.navlinks');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.textContent = isOpen ? '✕' : '☰';
    });
  }
});
  const SCRIPT_URL = "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec";
  const loginSection = document.getElementById("login-section");
  const dashSection = document.getElementById("dashboard-section");
  const loginForm = document.getElementById("login-form");
  const statusEl = document.getElementById("login-status");
  const loginBtn = document.getElementById("login-btn");

  function renderDashboard(data) {
    const s = data.student || {};
    document.getElementById("sheet-name").textContent = s.sheet_name || "";
    document.getElementById("student-name").textContent = s.student_name || "—";
    document.getElementById("student-location").textContent = s.location || "—";
    document.getElementById("payment-status").textContent = s.payment_status || "—";
    document.getElementById("attended-total").textContent = s.attended_total ?? 0;

    const body = document.getElementById("attendance-body");
    if (data.attendance && data.attendance.length) {
      body.innerHTML = data.attendance.map(r => `
        <tr>
          <td>${r.date}</td>
          <td><span class="badge ${r.status === "Пропуск" ? "miss" : ""}">${r.status}</span></td>
        </tr>
      `).join("");
    } else {
      body.innerHTML = '<tr><td colspan="2" style="color:var(--muted);">Немає записів.</td></tr>';
    }
    loginSection.classList.add("hidden");
    dashSection.classList.remove("hidden");
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = document.getElementById("phone").value.trim();
    const password = document.getElementById("password").value.trim();
    loginBtn.disabled = true;
    statusEl.className = "status-msg";
    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "login", phone, password })
      });
      const data = await res.json();
      if (data.ok) {
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        renderDashboard(data);
      } else {
        statusEl.textContent = data.error || "Помилка входу.";
        statusEl.className = "status-msg err";
      }
    } catch (err) {
      statusEl.textContent = "Помилка з'єднання.";
      statusEl.className = "status-msg err";
    } finally {
      loginBtn.disabled = false;
    }
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem("itexp_journal");
    dashSection.classList.add("hidden");
    loginSection.classList.remove("hidden");
    loginForm.reset();
  });

  const saved = sessionStorage.getItem("itexp_journal");
  if (saved) {
    try { renderDashboard(JSON.parse(saved)); } catch (e) {}
  }
