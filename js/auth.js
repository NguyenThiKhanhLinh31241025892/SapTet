/* SẮP TẾT — Authentication interactions.
 * Authentication requests are isolated from the presentation layer for backend integration.
 */
(() => {
  "use strict";
  const $ = (selector, root=document) => root.querySelector(selector);
  const toast = (message, type="info") => {
    if (window.SapTetUI?.toast) window.SapTetUI.toast({message,type});
    else if (window.STUI?.toast) window.STUI.toast({message,type});
    else {
      const region = document.createElement("div");
      region.className = "auth-fallback-toast";
      region.textContent = message;
      document.body.appendChild(region);
      setTimeout(()=>region.remove(),3000);
    }
  };
  const setLoading = (button, loading) => {
    if (!button) return;
    button.disabled = loading;
    button.classList.toggle("is-loading",loading);
    const label = $(".auth-button-label",button);
    if (label) label.textContent = loading ? "Đang xử lý..." : (button.dataset.defaultLabel || label.textContent);
  };
  const setError = (input, message) => {
    if (!input) return;
    input.classList.toggle("is-invalid",Boolean(message));
    input.setAttribute("aria-invalid",message ? "true" : "false");
    const error = document.getElementById(input.id+"-error");
    if (error) error.textContent = message || "";
  };
  const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  document.querySelectorAll("[data-toggle-password]").forEach(button=>{
    button.addEventListener("click",()=>{
      const input=document.getElementById(button.dataset.togglePassword);
      if (!input) return;
      const reveal=input.type==="password";
      input.type=reveal?"text":"password";
      button.setAttribute("aria-label",reveal?"Ẩn mật khẩu":"Hiện mật khẩu");
      button.innerHTML=reveal
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.3 0 2.5-.3 3.5-.8"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    });
  });
  document.querySelectorAll("[data-open-panel]").forEach(button=>{
    button.addEventListener("click",()=>{
      const target=button.dataset.openPanel;
      const login=$("#login-form"), forgot=$("#forgot-panel");
      if (!login || !forgot) return;
      login.hidden=target!=="login";
      $(".auth-heading")?.toggleAttribute("hidden",target==="forgot");
      forgot.hidden=target!=="forgot";
      $("#forgot-success").hidden=true;
      if (target==="forgot") $("#forgot-email").value=$("#login-email")?.value || "";
    });
  });
  document.querySelectorAll("[data-social]").forEach(button=>button.addEventListener("click",()=>{
    toast("Đăng nhập Google sẽ được tích hợp khi backend cấu hình OAuth.","info");
  }));
  document.querySelectorAll("[data-static-link]").forEach(link=>link.addEventListener("click",e=>{
    e.preventDefault(); toast("Trang nội dung này sẽ được bổ sung theo chính sách của website.","info");
  }));

  const login=$("#login-form");
  if(login) login.addEventListener("submit",e=>{
    e.preventDefault();
    const email=$("#login-email"), password=$("#login-password");
    let valid=true;
    if(!validEmail(email.value.trim())){setError(email,"Vui lòng nhập địa chỉ email hợp lệ.");valid=false;}else setError(email,"");
    if(!password.value){setError(password,"Vui lòng nhập mật khẩu.");valid=false;}else setError(password,"");
    if(!valid){toast("Vui lòng kiểm tra lại thông tin đăng nhập.","error");return;}
    const button=$('button[type="submit"]',login);
    setLoading(button,true);
    window.setTimeout(()=>{
      setLoading(button,false);
      const saved = (() => { try { return JSON.parse(localStorage.getItem("sapTetAccount") || "null"); } catch (_) { return null; } })();
      const fallbackName = email.value.trim().split("@")[0].replace(/[._-]+/g," ").replace(/\b\w/g, c=>c.toUpperCase());
      window.SapTetAccount?.setUser({name:saved?.name || fallbackName || "Khách hàng",email:email.value.trim()});
      toast("Đăng nhập thành công.","success");
    },650);
  });

  const forgot=$("#forgot-form");
  if(forgot) forgot.addEventListener("submit",e=>{
    e.preventDefault();
    const email=$("#forgot-email");
    if(!validEmail(email.value.trim())){setError(email,"Vui lòng nhập email hợp lệ.");return;}
    const button=$('button[type="submit"]',forgot);
    setLoading(button,true);
    window.setTimeout(()=>{setLoading(button,false);forgot.hidden=true;$("#forgot-success").hidden=false;},550);
  });

  const register=$("#register-form");
  const password=$("#register-password");
  if(password){
    password.addEventListener("input",()=>{
      const value=password.value;
      let score=0;
      if(value.length>=8)score++;
      if(/[a-z]/.test(value)&&/[A-Z]/.test(value))score++;
      if(/\d/.test(value))score++;
      if(/[^A-Za-z0-9]/.test(value))score++;
      const level=score<=1?"weak":score<=2?"medium":"strong";
      const strength=$(".auth-strength");
      strength.dataset.level=value?level:"";
      $("#strength-label").textContent=!value?"Độ mạnh mật khẩu":level==="weak"?"Mật khẩu yếu":level==="medium"?"Mật khẩu trung bình":"Mật khẩu mạnh";
    });
  }
  if(register) register.addEventListener("submit",e=>{
    e.preventDefault();
    const name=$("#register-name"),email=$("#register-email"),pass=$("#register-password"),confirm=$("#register-confirm"),terms=$("#register-terms");
    let valid=true;
    const checks=[
      [name,name.value.trim().length>=2,"Vui lòng nhập họ và tên hợp lệ."],
      [email,validEmail(email.value.trim()),"Vui lòng nhập địa chỉ email hợp lệ."],
      [pass,pass.value.length>=8 && /[a-z]/.test(pass.value) && /[A-Z]/.test(pass.value) && /\d/.test(pass.value),"Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, chữ thường và số."],
      [confirm,confirm.value===pass.value && Boolean(confirm.value),"Mật khẩu xác nhận chưa khớp."]
    ];
    checks.forEach(([input,ok,message])=>{setError(input,ok?"":message);if(!ok)valid=false;});
    $("#register-terms-error").textContent=terms.checked?"":"Bạn cần đồng ý với điều khoản để tiếp tục.";
    if(!terms.checked)valid=false;
    if(!valid){toast("Vui lòng kiểm tra các thông tin đăng ký.","error");return;}
    const button=$('button[type="submit"]',register);
    setLoading(button,true);
    window.setTimeout(()=>{
      setLoading(button,false);
      const fullName = name.value.trim();
      const userEmail = email.value.trim();
      window.SapTetAccount?.setUser({name:fullName,email:userEmail});
      register.hidden=true;
      $("#register-success").hidden=false;
      toast("Tạo tài khoản thành công.","success");
    },650);
  });
})();
