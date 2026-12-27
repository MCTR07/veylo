import { Component, Suspense, type ReactNode } from "react";

type Props = {
  name: string;
  saved: boolean;
  children: ReactNode;
};

// A missing route bundle should not unmount the board or erase a draft.
// Reload only by explicit choice and only when the board is already saved.
export class PageLoad extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    const { name, children, saved } = this.props;
    if (this.state.failed)
      return (
        <article className="personal settings41" role="alert">
          <h1>Could not open {name}.</h1>
          <p>Check your connection. Your workspace has not been reset.</p>
          {saved ? (
            <button
              type="button"
              className="solid"
              onClick={() => location.reload()}
            >
              Reload to try again
            </button>
          ) : (
            <p>Back up or sync your changes before reloading.</p>
          )}
        </article>
      );
    return (
      <Suspense
        fallback={
          <article className="personal settings41" aria-busy="true">
            <h1>{name}</h1>
            <p role="status">Opening {name}…</p>
          </article>
        }
      >
        {children}
      </Suspense>
    );
  }
}
