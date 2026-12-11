import { Trans, useLingui } from "@lingui/react/macro";

// Hai khối chỉ hiện khi sửa được, không thu gọn: tạo biến thể và tạo card nối tiếp.
function ActionSection({ title, children }) {
  return (
    <section className="gd-detail-section">
      <div className="gd-detail-section-head"><strong className="gd-detail-collapse">{title}</strong></div>
      <div className="gd-detail-list">{children}</div>
    </section>
  );
}

export function CardVariantSection({ onDuplicate }) {
  const { t } = useLingui();
  return (
    <ActionSection title={t`Biến thể card`}>
      <p className="gd-detail-empty"><Trans>Sao chép toàn bộ spec để thử phương án khác. Bản sao không giữ status hoặc dây nối.</Trans></p>
      <button className="btn ghost" type="button" onClick={onDuplicate}><Trans>Nhân bản thẻ</Trans></button>
    </ActionSection>
  );
}

// State loại/quan hệ do panel giữ (không reset khi đổi thẻ hay quyền sửa), ở đây chỉ hiển thị.
export function RelatedCardSection({ relatedType, relatedRelation, setRelatedType, setRelatedRelation, onCreateRelated }) {
  const { t } = useLingui();
  return (
    <ActionSection title={t`Tạo card liên quan`}>
      <label>
        <Trans>Loại card</Trans>
        <select value={relatedType} onChange={(event) => setRelatedType(event.target.value)}>
          <option value="mechanic">{t`Mechanic / System`}</option>
          <option value="ui-ux">{t`UI / UX`}</option>
          <option value="quest-level">{t`Gameplay Level`}</option>
          <option value="mission">{t`Mission`}</option>
          <option value="area">{t`Area`}</option>
          <option value="room">{t`Room / Space`}</option>
          <option value="item">{t`Item / Tool`}</option>
          <option value="playtest">{t`Playtest`}</option>
        </select>
      </label>
      <label>
        <Trans>Quan hệ</Trans>
        <select value={relatedRelation} onChange={(event) => setRelatedRelation(event.target.value)}>
          <option value="depends-on">{t`Phụ thuộc`}</option>
          <option value="unlocks">{t`Mở khóa`}</option>
          <option value="replaces">{t`Thay thế`}</option>
        </select>
      </label>
      <button className="btn ghost" type="button" onClick={() => onCreateRelated(relatedType, relatedRelation)}><Trans>+ Tạo & nối</Trans></button>
    </ActionSection>
  );
}
