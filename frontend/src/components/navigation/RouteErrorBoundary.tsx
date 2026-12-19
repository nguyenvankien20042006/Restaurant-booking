import { Component, type ReactNode } from 'react'

export default class RouteErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <section className="account-card account-card--auth" aria-labelledby="route-error-title">
          <h1 id="route-error-title">Chưa thể mở trang này</h1>
          <p role="alert">Tải lại trang hoặc chọn một mục trong thanh điều hướng.</p>
          <button className="account-button account-button--primary" type="button"
            onClick={() => window.location.reload()}>Tải lại trang</button>
        </section>
      )
    }
    return this.props.children
  }
}
