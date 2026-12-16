/** Chuyển trang: nội dung mới hiện dần. Template được dựng lại ở mỗi lần đổi trang. */
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return <div className="s-page">{children}</div>;
}
