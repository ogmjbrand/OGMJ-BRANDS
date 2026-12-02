'use client';

/**
 * Every field here edits through `editor.apply({ op: 'updateNodeProps', ... })`
 * -- there is no other way this component touches the document, so every
 * inspector edit is undoable exactly like a canvas edit.
 *
 * Style fields that are `Responsive<T>` (width/height/padding/margin/
 * display/flexDirection/gap/align/justify/textAlign) read and write the
 * CURRENTLY SELECTED VIEWPORT's override specifically, via
 * `readResponsive`/`writeResponsive` -- so the viewport switcher isn't just
 * a preview, it changes which breakpoint you're editing. Fields that are a
 * plain `StyleValue<T>` (background/color/borderRadius) aren't responsive
 * in the schema, so they're edited as one value regardless of viewport.
 */
import { useEffect, useRef, useState } from 'react';
import { findNode, safeObjectLookup, type DocumentNode } from '@/lib/document-model';
import { readResponsive, writeResponsive } from '@/lib/editor/responsiveValue';
import type { DocumentEditor } from '@/lib/editor/useDocumentEditor';
import { VIEWPORTS } from '@/lib/editor/useDocumentEditor';
import { AssetPicker } from './AssetPicker';
import { freshNodeId } from '@/lib/editor/createDefaultNode';
import { findNodeIncludingSlotDefaults, friendlyPropLabel, parsePropSchemaName } from '@/lib/editor/componentProps';
import type { ComponentInstanceNode } from '@/lib/document-model/types';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] uppercase tracking-wide text-[#9a9a9a]">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-md border border-[#D4AF37]/20 bg-[#121212] px-2.5 py-1.5 text-sm text-[#F0F0F0] outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/40';

/**
 * Commits on blur (and Enter, for single-line fields) rather than on every
 * keystroke -- dispatching an `updateNodeProps` operation per character
 * would flood undo history with one entry per keystroke instead of one
 * coherent edit. The local draft resyncs from the external `value` when it
 * changes while the field is NOT focused (e.g. after an undo), so this
 * never shows stale text, but never clobbers what's mid-typing either.
 */
export function TextField({ value, onChange, textarea }: { value: string; onChange: (v: string) => void; textarea?: boolean }) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);

  function commit() {
    if (draft !== value) onChange(draft);
  }

  const shared = {
    className: inputClass,
    value: draft,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      commit();
    },
  };

  if (textarea) {
    return <textarea rows={3} {...shared} />;
  }
  return (
    <input
      type="text"
      {...shared}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

function SelectField({ value, options, onChange }: { value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void }) {
  return (
    <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function asPlainString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'token' in (value as Record<string, unknown>)) {
    return `token: ${(value as { token: string }).token}`;
  }
  return '';
}

export function Inspector({ editor, businessId }: { editor: DocumentEditor; businessId: string }) {
  const node = editor.selectedNodeId ? findNode(editor.document.root, editor.selectedNodeId) : null;

  if (!node) {
    return <div className="p-4 text-sm text-[#7a7a7a]">Select an element on the canvas or in the layer tree to edit it.</div>;
  }

  function setProp(path: string[], value: unknown) {
    editor.apply({ op: 'updateNodeProps', nodeId: node!.id, path, value });
  }

  const style = (node as { style?: Record<string, unknown> }).style ?? {};
  const viewport = editor.viewport;

  function responsiveField(key: string, label: string) {
    const current = readResponsive(style[key] as never, viewport) ?? '';
    return (
      <Field key={key} label={`${label} (${VIEWPORTS.find((v) => v.key === viewport)?.label})`}>
        <TextField value={String(current ?? '')} onChange={(v) => setProp(['style', key], writeResponsive(style[key] as never, viewport, v))} />
      </Field>
    );
  }

  function plainStyleField(key: string, label: string) {
    return (
      <Field key={key} label={label}>
        <TextField value={asPlainString(style[key])} onChange={(v) => setProp(['style', key], v)} />
      </Field>
    );
  }

  return (
    <div className="space-y-5 overflow-y-auto p-4 text-sm">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="rounded bg-[#D4AF37]/10 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-[#D4AF37]">{node.kind}</span>
          <span className="truncate text-xs text-[#6b6b6b]">{node.id}</span>
        </div>
      </div>

      <KindFields node={node} setProp={setProp} editor={editor} businessId={businessId} />

      <div className="space-y-3 border-t border-white/5 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#D4AF37]/80">Layout &amp; Style</h3>
        {responsiveField('width', 'Width')}
        {responsiveField('height', 'Height')}
        {responsiveField('padding', 'Padding')}
        {responsiveField('margin', 'Margin')}
        {responsiveField('gap', 'Gap')}
        <Field label="Display">
          <SelectField
            value={String(readResponsive(style.display as never, viewport) ?? 'block')}
            options={[
              { value: 'block', label: 'Block' },
              { value: 'flex', label: 'Flex' },
              { value: 'grid', label: 'Grid' },
              { value: 'none', label: 'None (hidden)' },
            ]}
            onChange={(v) => setProp(['style', 'display'], writeResponsive(style.display as never, viewport, v))}
          />
        </Field>
        <Field label="Text align">
          <SelectField
            value={String(readResponsive(style.textAlign as never, viewport) ?? 'left')}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'center', label: 'Center' },
              { value: 'right', label: 'Right' },
            ]}
            onChange={(v) => setProp(['style', 'textAlign'], writeResponsive(style.textAlign as never, viewport, v))}
          />
        </Field>
        {plainStyleField('background', 'Background color')}
        {plainStyleField('color', 'Text color')}
        {plainStyleField('borderRadius', 'Corner radius')}
      </div>

      <EffectsFields style={style} setProp={setProp} />

      <div className="space-y-3 border-t border-white/5 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#D4AF37]/80">Accessibility</h3>
        <Field label="A11y label">
          <TextField value={(node as { a11yLabel?: string }).a11yLabel ?? ''} onChange={(v) => setProp(['a11yLabel'], v || undefined)} />
        </Field>
      </div>
    </div>
  );
}

type FilterKey = 'blurPx' | 'brightness' | 'contrast' | 'saturate' | 'grayscale' | 'hueRotateDeg';
interface ShadowDraft {
  offsetX: number;
  offsetY: number;
  blur: number;
  spread?: number;
  color: unknown;
  inset?: boolean;
}

const DEFAULT_SHADOW: ShadowDraft = { offsetX: 0, offsetY: 4, blur: 12, color: 'rgba(0,0,0,0.35)' };

/**
 * `style.effects` (filters + a drop shadow) is a REAL, already-rendered CSS
 * effect -- `DocumentRenderer.tsx`'s `nodeInlineStyle` applies both -- but
 * until now had no editor surface at all, the same "schema and renderer
 * support it, nothing lets a user set it" gap this codebase has already
 * closed for other fields (e.g. the video block). Deliberately a single
 * shadow, not a list: one drop shadow covers the common case without
 * building a list-management UI nothing has asked for yet.
 */
function EffectsFields({ style, setProp }: { style: Record<string, unknown>; setProp: (path: string[], value: unknown) => void }) {
  const effects = (style.effects as { filters?: Partial<Record<FilterKey, number>>; shadows?: ShadowDraft[] } | undefined) ?? {};
  const filters = effects.filters ?? {};
  const shadow = effects.shadows?.[0];

  function filterField(key: FilterKey, label: string) {
    return (
      <Field key={key} label={label}>
        <TextField
          value={filters[key] !== undefined ? String(filters[key]) : ''}
          onChange={(v) => {
            const trimmed = v.trim();
            const parsed = trimmed === '' ? undefined : Number(trimmed);
            setProp(['style', 'effects', 'filters', key], parsed === undefined || Number.isFinite(parsed) ? parsed : undefined);
          }}
        />
      </Field>
    );
  }

  function updateShadow(patch: Partial<ShadowDraft>) {
    setProp(['style', 'effects', 'shadows'], [{ ...DEFAULT_SHADOW, ...shadow, ...patch }]);
  }

  function numberField(label: string, value: number, onChange: (n: number) => void) {
    return (
      <Field label={label}>
        <TextField value={String(value)} onChange={(v) => onChange(Number(v) || 0)} />
      </Field>
    );
  }

  return (
    <div className="space-y-3 border-t border-white/5 pt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#D4AF37]/80">Effects</h3>
      {filterField('blurPx', 'Blur (px)')}
      {filterField('brightness', 'Brightness (1 = normal)')}
      {filterField('contrast', 'Contrast (1 = normal)')}
      {filterField('saturate', 'Saturate (1 = normal)')}
      {filterField('grayscale', 'Grayscale (0-1)')}
      {filterField('hueRotateDeg', 'Hue rotate (deg)')}

      <label className="flex items-center gap-2 pt-1 text-xs text-[#9a9a9a]">
        <input
          type="checkbox"
          checked={!!shadow}
          onChange={(e) => setProp(['style', 'effects', 'shadows'], e.target.checked ? [DEFAULT_SHADOW] : undefined)}
        />
        Drop shadow
      </label>
      {shadow && (
        <div className="grid grid-cols-2 gap-2 pl-1">
          {numberField('Offset X', shadow.offsetX, (n) => updateShadow({ offsetX: n }))}
          {numberField('Offset Y', shadow.offsetY, (n) => updateShadow({ offsetY: n }))}
          {numberField('Blur', Math.max(0, shadow.blur), (n) => updateShadow({ blur: Math.max(0, n) }))}
          <Field label="Spread">
            <TextField
              value={shadow.spread !== undefined ? String(shadow.spread) : ''}
              onChange={(v) => updateShadow({ spread: v.trim() === '' ? undefined : Number(v) || 0 })}
            />
          </Field>
          <div className="col-span-2">
            <Field label="Color">
              <TextField value={asPlainString(shadow.color)} onChange={(v) => updateShadow({ color: v })} />
            </Field>
          </div>
          <label className="col-span-2 flex items-center gap-2 text-xs text-[#9a9a9a]">
            <input type="checkbox" checked={!!shadow.inset} onChange={(e) => updateShadow({ inset: e.target.checked || undefined })} />
            Inset
          </label>
        </div>
      )}
    </div>
  );
}

function KindFields({
  node,
  setProp,
  editor,
  businessId,
}: {
  node: DocumentNode;
  setProp: (path: string[], value: unknown) => void;
  editor: DocumentEditor;
  businessId: string;
}) {
  switch (node.kind) {
    case 'heading':
      return (
        <div className="space-y-3">
          <Field label="Text">
            <TextField value={node.text} onChange={(v) => setProp(['text'], v)} />
          </Field>
          <Field label="Level">
            <SelectField
              value={String(node.level)}
              options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `H${n}` }))}
              onChange={(v) => setProp(['level'], Number(v))}
            />
          </Field>
        </div>
      );
    case 'text':
      return (
        <Field label="Text">
          <TextField value={node.text} onChange={(v) => setProp(['text'], v)} textarea />
        </Field>
      );
    case 'button':
      return (
        <div className="space-y-3">
          <Field label="Label">
            <TextField value={node.label} onChange={(v) => setProp(['label'], v)} />
          </Field>
          <Field label="Link (URL or /path)">
            <TextField value={node.href} onChange={(v) => setProp(['href'], v)} />
          </Field>
          <Field label="Variant">
            <SelectField
              value={node.variant ?? 'primary'}
              options={[
                { value: 'primary', label: 'Primary' },
                { value: 'secondary', label: 'Secondary' },
                { value: 'ghost', label: 'Ghost' },
              ]}
              onChange={(v) => setProp(['variant'], v)}
            />
          </Field>
        </div>
      );
    case 'image': {
      // SECURITY: safeObjectLookup, not a raw bracket access -- assetRef is
      // document-supplied data and must never resolve __proto__/constructor/
      // prototype to real JS machinery (see security.ts's own doc comment).
      const currentAsset = node.assetRef ? safeObjectLookup(editor.document.assets, node.assetRef) : undefined;
      return (
        <div className="space-y-3">
          <Field label="Image">
            <AssetPicker
              assets={editor.document.assets}
              kindFilter="image"
              businessId={businessId}
              selectedAssetId={node.assetRef}
              onSelect={(assetId) => setProp(['assetRef'], assetId)}
              onAddByUrl={(url, altText) => {
                // Replacing: reuse the SAME assetRef id the node already has
                // (this is what makes "add by URL" double as "replace image"
                // when a node already points at an asset); otherwise mint a
                // fresh one and point the node at it.
                const assetId = node.assetRef || freshNodeId('asset');
                editor.apply({ op: 'upsertAsset', assetId, asset: { id: assetId, kind: 'image', url, altText: altText || undefined } });
                if (assetId !== node.assetRef) setProp(['assetRef'], assetId);
              }}
            />
          </Field>
          {currentAsset && (
            <Field label="Alt text">
              <TextField
                value={currentAsset.altText ?? ''}
                onChange={(v) => editor.apply({ op: 'upsertAsset', assetId: currentAsset.id, asset: { ...currentAsset, altText: v || undefined } })}
              />
            </Field>
          )}
          <Field label="Caption">
            <TextField value={node.caption ?? ''} onChange={(v) => setProp(['caption'], v || undefined)} />
          </Field>
          <Field label="Fit">
            <SelectField
              value={node.objectFit ?? 'cover'}
              options={[
                { value: 'cover', label: 'Cover' },
                { value: 'contain', label: 'Contain' },
              ]}
              onChange={(v) => setProp(['objectFit'], v)}
            />
          </Field>
        </div>
      );
    }
    case 'video':
      return (
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm text-[#E5E5E5]">
            <input type="checkbox" checked={!!node.autoplay} onChange={(e) => setProp(['autoplay'], e.target.checked)} />
            Autoplay
          </label>
          <label className="flex items-center gap-2 text-sm text-[#E5E5E5]">
            <input type="checkbox" checked={!!node.loop} onChange={(e) => setProp(['loop'], e.target.checked)} />
            Loop
          </label>
          <label className="flex items-center gap-2 text-sm text-[#E5E5E5]">
            <input type="checkbox" checked={!!node.muted} onChange={(e) => setProp(['muted'], e.target.checked)} />
            Muted
          </label>
        </div>
      );
    case 'componentInstance':
      return <ComponentInstanceFields node={node} editor={editor} />;
    case 'scene3d':
      return (
        <p className="rounded-md border border-[#D4AF37]/15 bg-[#161616] p-2.5 text-xs text-[#9a9a9a]">
          3D scenes render their poster image today (see ARCHITECTURE.md) -- there&apos;s no scene editor yet.
        </p>
      );
    default:
      return null;
  }
}

/**
 * Real component-instance editing: a variant selector (when the component
 * defines any) and one field per `propSchema` entry, writing through
 * `propOverrides` -- see `presetComponents.ts`'s module doc comment for the
 * `"<templateNodeId>__<field>"` convention `parsePropSchemaName` reads back.
 * Every write is a normal `updateNodeProps` operation (nodeId: the
 * INSTANCE, path: ['propOverrides', templateNodeId, field]) -- same undo
 * history, same `setNodeProp` path-segment hardening as every other field
 * in this file, nothing instance-editing-specific about the plumbing.
 */
function ComponentInstanceFields({ node, editor }: { node: ComponentInstanceNode; editor: DocumentEditor }) {
  const definition = safeObjectLookup(editor.document.components, node.componentId);
  if (!definition) {
    return (
      <p className="rounded-md border border-[#D4AF37]/15 bg-[#161616] p-2.5 text-xs text-[#9a9a9a]">
        This instance references component <span className="text-[#D4AF37]">&quot;{node.componentId}&quot;</span>, which no
        longer exists. It renders as an invisible placeholder until the component is restored or this instance is removed.
      </p>
    );
  }

  const variant = node.variantId ? definition.variants.find((v) => v.id === node.variantId) : undefined;

  function setOverride(nodeId: string, field: string, value: unknown) {
    editor.apply({ op: 'updateNodeProps', nodeId: node.id, path: ['propOverrides', nodeId, field], value });
  }

  return (
    <div className="space-y-3">
      <p className="rounded-md border border-[#D4AF37]/15 bg-[#161616] p-2 text-xs text-[#9a9a9a]">
        Instance of <span className="text-[#D4AF37]">{definition.name}</span>
      </p>

      {definition.variants.length > 0 && (
        <Field label="Variant">
          <SelectField
            value={node.variantId ?? ''}
            options={[{ value: '', label: 'Default' }, ...definition.variants.map((v) => ({ value: v.id, label: v.name }))]}
            onChange={(v) => editor.apply({ op: 'updateNodeProps', nodeId: node.id, path: ['variantId'], value: v || undefined })}
          />
        </Field>
      )}

      {definition.propSchema.map((propDef) => {
        const parsed = parsePropSchemaName(propDef.name);
        if (!parsed) return null; // malformed propSchema entry -- never crash the inspector over it
        const templateNode = findNodeIncludingSlotDefaults(definition.template, parsed.nodeId);
        const instanceValue = (node.propOverrides as Record<string, Record<string, unknown>> | undefined)?.[parsed.nodeId]?.[parsed.field];
        const variantValue = (variant?.propOverrides as Record<string, Record<string, unknown>> | undefined)?.[parsed.nodeId]?.[parsed.field];
        const templateValue = templateNode ? (templateNode as unknown as Record<string, unknown>)[parsed.field] : undefined;
        const current = instanceValue ?? variantValue ?? templateValue ?? propDef.default;

        return (
          <Field key={propDef.name} label={friendlyPropLabel(parsed)}>
            <TextField value={typeof current === 'string' ? current : String(current ?? '')} onChange={(v) => setOverride(parsed.nodeId, parsed.field, v)} />
          </Field>
        );
      })}

      <p className="pt-1 text-[11px] text-[#6b6b6b]">
        Slot-based regions (e.g. nav links, pricing plans) are edited as a group for now -- per-item editing inside a slot is
        planned for a follow-up stage.
      </p>
    </div>
  );
}
