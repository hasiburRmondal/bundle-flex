import "@shopify/ui-extensions/preact";
import {render,h} from "preact";
export default async function () {
  const id = typeof shopify !== 'undefined' ? shopify.data?.selected?.[0]?.id : null;
  render(h('s-admin-block',{heading:'BundleFlex – Diagnostic'},h('s-stack',{direction:'block',gap:'base'},h('s-text',{},'BundleFlex extension loaded successfully.'),h('s-text',{},`Order ID: ${id || 'Not available'}`))),document.body);
}
