// Kiểm thử chart bằng DOM/API mock; không thay thế kiểm tra bố cục trên trình duyệt.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

class Element {
    constructor() {
        this.children=[];this.events={};this.attributes={};
        this.style={setProperty(name,value){this[name]=value;}};
        this.value="";this.hidden=false;this.textContent="";this.scrollWidth=1000;
    }
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(name,value){this.attributes[name]=value;}
    addEventListener(name,fn){this.events[name]=fn;}
    click(){this.events.click?.();}
}

async function main(){
    const nodes=new Map();
    const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
    get("analytics-range").value="30";
    const data={
        start_date:"2026-11-17",end_date:"2026-12-16",
        daily_orders:[{date:"2026-12-15",total:3,active:2,cancelled:1},{date:"2026-12-16",total:1,active:1,cancelled:0}],
        order_statuses:[{status:"Hoàn tất",order_count:3},{status:"Đã hủy",order_count:1}],
        payment_methods:[{method:"VNPay",revenue:784000,payment_count:1},{method:"COD",revenue:500000,payment_count:2}],
        top_items:[{item_type:"combo",item_name:"Combo Tết",total_sold:4,line_value:1600000},{item_type:"product",item_name:"Trà",total_sold:1,line_value:60000}]
    };
    let mode="data";
    const calls=[];
    const window={apiRequest:async url=>{
        calls.push(url);
        if(mode==="error")throw Error("API lỗi");
        if(mode==="empty")return {start_date:data.start_date,end_date:data.end_date,daily_orders:[],order_statuses:[],payment_methods:[],top_items:[]};
        return data;
    }};
    const document={getElementById:get,createElement:()=>new Element()};
    vm.runInContext(fs.readFileSync(path.join(__dirname,"../../admin/js/analytics.js"),"utf8"),vm.createContext({window,document,Intl}));
    window.SapTetAnalytics.init();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(calls[0],"/admin/dashboard/analytics?days=30");
    assert.match(get("analytics-period").textContent,/16\/12\/2026/);
    assert.match(get("analytics-daily-detail").textContent,/16\/12\/2026/);
    // Chọn ngày 15/12 tại biểu đồ cột.
    get("analytics-daily").children[1].children[0].children[0].click();
    assert.match(get("analytics-daily-detail").textContent,/3 đơn/);
    assert.match(get("analytics-daily-detail").textContent,/1 đã hủy/);
    get("analytics-top").children[1].click();
    assert.match(get("analytics-top-detail").textContent,/Trà/);
    get("analytics-status").children[1].children[1].click();
    assert.match(get("analytics-status-detail").textContent,/25%/);
    get("analytics-payment").children[1].children[1].click();
    assert.match(get("analytics-payment-detail").textContent,/500\.000 đ/);
    get("analytics-range").value="7";
    await get("analytics-range").events.change();
    assert.equal(calls.at(-1),"/admin/dashboard/analytics?days=7");
    mode="empty";await window.SapTetAnalytics.refresh();
    assert.match(get("analytics-payment").children[0].textContent,/Không có doanh thu/);
    mode="error";await window.SapTetAnalytics.refresh();
    assert.equal(get("analytics-error").hidden,false);
    assert.equal(get("analytics-error").textContent,"API lỗi");
    assert.equal(get("analytics-grid").attributes["aria-busy"],"false");
    console.log("PASS: tải dữ liệu, chọn cột, chọn mặt hàng, chọn chú giải, bộ lọc, rỗng, lỗi, refresh.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
