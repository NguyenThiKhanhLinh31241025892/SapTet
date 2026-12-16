// Charts dùng HTML/CSS, không cài thư viện và không gọi CDN.
(function () {
    "use strict";
    const $ = id => document.getElementById(id);
    const num = value => Math.max(0, Number(value) || 0);
    const int = value => num(value).toLocaleString("vi-VN");
    const money = value => int(value) + " đ";
    const compact = value => new Intl.NumberFormat("vi-VN", { notation:"compact", maximumFractionDigits:1 }).format(num(value));
    const fullDate = value => String(value || "").split("-").reverse().join("/");
    const shortDate = value => fullDate(value).slice(0,5);
    const percent = (value, total) => (total ? num(value) * 100 / total : 0).toLocaleString("vi-VN", { maximumFractionDigits:1 }) + "%";
    const palette = ["#892320","#c39a50","#64866d","#bd6553","#8c88a1","#a99b80","#516d83","#dca871"];
    const statusColors = {
        "Chờ xác nhận":"#c39a50", "Đã xác nhận":"#892320", "Đang chuẩn bị":"#bd6553",
        "Đang giao":"#516d83", "Hoàn tất":"#64866d", "Đã hủy":"#a99b80"
    };
    const typeNames = { product:"Món lẻ / Thiệp", combo:"Combo", custom_box:"Hộp tự chọn" };
    let initialized = false;
    let requestId = 0;

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function setText(id, text) { $(id).textContent = text; }
    function empty(id, text) { $(id).replaceChildren(el("div","analytics-empty",text)); }
    function button(className, title) {
        const b = el("button","analytics-hit " + className);
        b.type = "button";
        b.setAttribute("aria-label",title);
        b.setAttribute("title",title);
        b.setAttribute("aria-pressed","false");
        return b;
    }
    function dot(color) { const node=el("span","analytics-dot"); node.style.background=color; node.setAttribute("aria-hidden","true"); return node; }
    function activate(buttons, selected) { buttons.forEach(b=>b.setAttribute("aria-pressed", String(b===selected))); }

    function renderDaily(rawDays) {
        const days = Array.isArray(rawDays) ? rawDays : [];
        if (!days.length) { empty("analytics-daily","Chưa có dữ liệu đơn hàng."); setText("analytics-daily-detail","—"); return; }
        const max = Math.max(1, ...days.map(day => num(day.total)));
        const range = el("div","analytics-axis");
        range.append(el("span","","Tổng: " + int(days.reduce((sum,day)=>sum+num(day.total),0)) + " đơn"),el("span","", "Cao nhất/ngày: " + int(Math.max(...days.map(day=>num(day.total))))));
        const scroll = el("div","analytics-daily-scroll");
        const columns = el("div","analytics-columns");
        const labels = el("div","analytics-column-labels");
        columns.style.setProperty("--days",days.length);
        labels.style.setProperty("--days",days.length);
        const buttons = [];
        days.forEach((day,i)=>{
            const description = fullDate(day.date)+": "+int(day.total)+" đơn, "+int(day.active)+" không hủy, "+int(day.cancelled)+" đã hủy";
            const b=button("analytics-column",description);
            const stack=el("span","analytics-stack");
            const active=el("span","analytics-active");
            const cancelled=el("span","analytics-cancelled");
            active.style.height=(num(day.active)/max*100)+"%";
            cancelled.style.height=(num(day.cancelled)/max*100)+"%";
            stack.append(active,cancelled);
            b.append(stack);
            b.addEventListener("click",()=>{activate(buttons,b);setText("analytics-daily-detail",description);});
            buttons.push(b);
            columns.append(b);
            const every=days.length>30?7:days.length>7?4:1;
            labels.append(el("span","",i===0 || i===days.length-1 || (i%every===0 && i<days.length-2) ? shortDate(day.date) : ""));
        });
        scroll.append(columns,labels);
        const legend = el("div","analytics-inline-legend");
        const activeLegend=el("span");activeLegend.append(dot("#892320"),el("span","","Không bị hủy"));
        const cancelledLegend=el("span");cancelledLegend.append(dot("#a99b80"),el("span","","Đã hủy"));
        legend.append(activeLegend,cancelledLegend);
        $("analytics-daily").replaceChildren(range,scroll,legend);
        buttons[buttons.length-1].click();
        scroll.scrollLeft=scroll.scrollWidth;
    }

    function renderTop(raw) {
        const rows = Array.isArray(raw)?raw:[];
        if (!rows.length) { empty("analytics-top","Không có mặt hàng bán ra trong kỳ."); setText("analytics-top-detail","—"); return; }
        const max = Math.max(1,...rows.map(row=>num(row.total_sold)));
        const buttons=[];
        rows.forEach((row,i)=>{
            const name=row.item_name || "Sản phẩm";
            const detail=name+" · "+(typeNames[row.item_type]||row.item_type||"Mặt hàng")+
                " · "+int(row.total_sold)+" đã đặt · Giá trị dòng hàng: "+money(row.line_value);
            const b=button("analytics-ranking",detail);
            const label=el("span","analytics-rank-label");
            label.append(el("span","analytics-rank-name",(i+1)+". "+name),el("span","analytics-rank-value",int(row.total_sold)));
            const track=el("span","analytics-track");
            const fill=el("span","analytics-fill");
            fill.style.width=(num(row.total_sold)/max*100)+"%";
            track.append(fill); b.append(label,track);
            b.addEventListener("click",()=>{activate(buttons,b);setText("analytics-top-detail",detail);});
            buttons.push(b);
        });
        $("analytics-top").replaceChildren(...buttons);
        buttons[0].click();
    }

    function renderDonut(id,detailId,raw,options) {
        const rows=Array.isArray(raw)?raw:[];
        const total=rows.reduce((sum,row)=>sum+num(options.value(row)),0);
        if (!total) {
            empty(id,options.empty);
            const extra=options.zeroDetail ? options.zeroDetail(rows) : "";
            setText(detailId,extra || "—");
            return;
        }
        const positive=rows.filter(row=>num(options.value(row))>0);
        let start=0;
        const slices=positive.map((row,i)=>{
            const end=i===positive.length-1?100:start+num(options.value(row))/total*100;
            const color=options.color?.(row,i)||palette[i%palette.length];
            const slice={row,color,start,end};start=end;return slice;
        });
        const donut=el("div","analytics-donut");
        donut.style.background="conic-gradient("+slices.map(s=>s.color+" "+s.start+"% "+s.end+"%").join(",")+")";
        donut.setAttribute("role","img");
        donut.setAttribute("aria-label",options.title+": "+slices.map(s=>options.label(s.row)+" "+percent(options.value(s.row),total)).join(", "));
        const center=el("div","analytics-donut-center");
        center.append(el("strong","",options.center(total)),el("small","",options.unit));
        donut.append(center);
        const legend=el("div","analytics-legend");
        const buttons=[];
        slices.forEach(({row,color})=>{
            const label=options.label(row);
            const value=num(options.value(row));
            const detail=options.detail(row,total);
            const b=button("analytics-legend-row",detail);
            b.append(dot(color),el("span","analytics-legend-name",label),el("span","analytics-legend-val",options.format(value)+" · "+percent(value,total)));
            b.addEventListener("click",()=>{activate(buttons,b);setText(detailId,detail);});
            buttons.push(b);legend.append(b);
        });
        $(id).replaceChildren(donut,legend);
        buttons[0].click();
    }

    function render(data) {
        setText("analytics-period",fullDate(data.start_date)+" – "+fullDate(data.end_date));
        renderDaily(data.daily_orders);
        renderTop(data.top_items);
        renderDonut("analytics-status","analytics-status-detail",data.order_statuses,{
            title:"Trạng thái đơn", label:r=>r.status, value:r=>r.order_count,
            color:r=>statusColors[r.status], center:int, unit:"Tổng số đơn", format:int,
            empty:"Không có đơn hàng trong kỳ.",
            detail:(r,total)=>r.status+": "+int(r.order_count)+" đơn ("+percent(r.order_count,total)+")"
        });
        renderDonut("analytics-payment","analytics-payment-detail",data.payment_methods,{
            title:"Phương thức thanh toán",label:r=>r.method,value:r=>r.revenue,
            center:compact,unit:"VNĐ thực thu",format:compact,
            empty:"Không có doanh thu thực thu trong kỳ.",
            zeroDetail: rows=>rows.length?"Số tiền thực thu bằng 0 · "+int(rows.reduce((sum,r)=>sum+num(r.payment_count),0))+" giao dịch thành công":"",
            detail:(r,total)=>r.method+": "+money(r.revenue)+" ("+percent(r.revenue,total)+") · "+int(r.payment_count)+" giao dịch"
        });
    }

    function clearCharts(message) {
        ["analytics-daily","analytics-status","analytics-payment","analytics-top"].forEach(id=>empty(id,message));
        ["analytics-daily-detail","analytics-status-detail","analytics-payment-detail","analytics-top-detail"].forEach(id=>setText(id,"—"));
    }
    async function refresh() {
        const id=++requestId;
        $("analytics-grid").setAttribute("aria-busy","true");
        $("analytics-error").hidden=true;
        setText("analytics-period","Đang tải dữ liệu...");
        clearCharts("Đang tải...");
        try {
            const days=$("analytics-range").value;
            const response=await window.apiRequest("/admin/dashboard/analytics?days="+encodeURIComponent(days));
            if(id!==requestId)return;
            render(response?.data || response);
        } catch(error) {
            if(id!==requestId)return;
            setText("analytics-period","Không thể tải dữ liệu phân tích.");
            setText("analytics-error",error.message||"Vui lòng thử lại.");
            $("analytics-error").hidden=false;
            clearCharts("Không có dữ liệu hiển thị.");
        } finally {
            if(id===requestId)$("analytics-grid").setAttribute("aria-busy","false");
        }
    }
    function init() {
        if(initialized||!$("analytics-section"))return;
        initialized=true;
        $("analytics-range").addEventListener("change",refresh);
        refresh();
    }
    window.SapTetAnalytics={init,refresh};
})();
