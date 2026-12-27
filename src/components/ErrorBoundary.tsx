import { Component, type ReactNode } from 'react';
import { recordError } from '../utils/errorLog';

interface Props { children: ReactNode; fallback: ReactNode; /** Tries again when this value changes. */ resetKey?: unknown }
interface State { failed: boolean; resetKey: unknown }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError() { return { failed: true }; }

  static getDerivedStateFromProps(props: Props, state: State) {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  componentDidCatch(error: unknown) { recordError('render', error); }

  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
