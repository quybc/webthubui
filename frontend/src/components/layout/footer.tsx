export default function Footer() {
  return (
    <footer className="mt-12 border-t border-border bg-accent">
      <div className="container-shop grid gap-8 py-10 md:grid-cols-4">
        <div>
          <h3 className="mb-3 text-base font-bold text-primary">SHOP THU BÙI</h3>
          <p className="text-sm text-neutral-600">
            Chuyên mỹ phẩm và đồ gia dụng chính hãng, ưu đãi mỗi ngày.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-neutral-500">
            <span className="rounded-full bg-white px-2 py-1">Chính hãng</span>
            <span className="rounded-full bg-white px-2 py-1">Freeship</span>
            <span className="rounded-full bg-white px-2 py-1">Đổi trả 7 ngày</span>
          </div>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold">Chính sách</h4>
          <ul className="space-y-2 text-sm text-neutral-600">
            <li>Chính sách đổi trả</li>
            <li>Chính sách vận chuyển</li>
            <li>Chính sách bảo mật</li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold">Liên hệ</h4>
          <ul className="space-y-2 text-sm text-neutral-600">
            <li>Hotline: 0900 123 456</li>
            <li>Email: hello@shopthubui.vn</li>
            <li>Địa chỉ: TP. Hồ Chí Minh</li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold">Mạng xã hội</h4>
          <ul className="space-y-2 text-sm text-neutral-600">
            <li>Facebook</li>
            <li>Instagram</li>
            <li>TikTok</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-neutral-500">
        © {new Date().getFullYear()} SHOP THU BÙI. All rights reserved.
      </div>
    </footer>
  );
}
