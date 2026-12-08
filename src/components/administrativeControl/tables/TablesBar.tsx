import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import "./TablesBar.css";
import { Product } from "../products/RegisterProducts";
import { STATE } from "../../constants/state";

interface Order {
  idOrder: string;
  account?: number | string;
  products: Product | Product[];
}

export interface Payload {
  id?: string;
  state?: string;
  idTable: number;
  order: Order | null;
  account?: number | string;
}

interface PayloadForm {
  idTable: string;
  account: string;
}

type StatusFilter = "todas" | "livres" | "ocupadas";

const EMPTY_FORM: PayloadForm = {
  idTable: "",
  account: "",
};

export const API_URL = process.env.REACT_APP_API_URL;

export async function fetchPayload(): Promise<Payload[]> {
  const response = await fetch(`${API_URL}/tables/list`);

  if (!response.ok) {
    throw new Error(`Erro ${response.status} ao buscar mesas`);
  }

  const data = await response.json();
  console.log("Resposta de /tables/list:", data); // temporário: pode apagar depois
  return Array.isArray(data) ? data : [];
}

async function saveTables(form: PayloadForm) {
  const response = await fetch(`${API_URL}/tables/create/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      idTable: Number(form.idTable),
      // a conta começa em 0 quando o campo não existe no formulário
      account: form.account ? parseFloat(form.account) : 0,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Erro ao salvar a mesa");
  }
}

async function deleteTable(idTable: number) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API_URL}/tables/delete/${idTable}`, {
    method: "DELETE",
    headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    }
  });
  if (!response.ok) throw new Error("Erro ao excluir a mesa");
}

// Registra o pagamento da conta da mesa
async function payTable(idTable: number) {
  const response = await fetch(`${API_URL}/tables/payment/${idTable}`, {
    method: "GET",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Erro ao pagar a conta");
  }
}

// Libera a mesa (o back-end limpa o pedido)
async function releaseTable(idTable: number) {
  const response = await fetch(`${API_URL}/tables/finallyTables/${idTable}`, {
    method: "GET",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Erro ao liberar a mesa");
  }
}

type ModalAction = "pay" | "release" | null;

// Usa o "state" que o back-end envia ("OCUPADO"); se não vier, olha o pedido
function isOccupied(payload: Payload): boolean {
  if (payload.state) return payload.state.toUpperCase() === "OCUPADO";
  return payload.order != null;
}

// Lista de produtos do pedido da mesa (sempre um array)
function getProducts(payload: Payload): Product[] {
  const products = payload.order?.products;
  if (!products) return [];
  return Array.isArray(products) ? products : [products];
}

// Ajuste aqui os nomes dos campos conforme a interface Product
function describeProduct(product: Product) {
  const p = product as unknown as Record<string, unknown>;
  const name = String(p.name ?? p.nome ?? p.description ?? "Produto");
  const price = Number(p.price ?? p.preco ?? p.value ?? 0);
  const quantity = Number(p.quantity ?? p.quantidade ?? 1);
  return { name, price, quantity };
}

const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Mostra o "account" exatamente como o back-end enviou (sem nenhum cálculo).
// Procura na mesa e, se não houver, dentro do pedido.
function showAccount(payload: Payload): string {
  const raw = payload.account ?? payload.order?.account;
  if (raw === undefined || raw === null || raw === "") return "—";
  if (typeof raw === "number") return formatBRL(raw);
  const asNumber = Number(raw);
  return Number.isNaN(asNumber) ? String(raw) : formatBRL(asNumber);
}

function TablesBar() {
  const [payloads, setPayloads] = useState<Payload[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todas");
  const [error, setError] = useState<string | null>(null);
  const [savingTables, setSavingTables] = useState(false);
  const [formTables, setFormTables] = useState<PayloadForm>(EMPTY_FORM);
  const [selectedTable, setSelectedTable] = useState<Payload | null>(null);
  const [modalAction, setModalAction] = useState<ModalAction>(null);
  // ids das mesas cuja conta foi paga com sucesso (o botão fica verde "Pago")
  const [paidTables, setPaidTables] = useState<number[]>([]);

  useEffect(() => {
    setSelectedTable((prev) =>
      prev
        ? payloads.find((p) =>
            prev.id ? p.id === prev.id : p.idTable === prev.idTable
          ) ?? null
        : null
    );
  }, [payloads]);

  useEffect(() => {
    if (!selectedTable) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedTable(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedTable]);

  async function loadPayload() {
    setLoading(true);
    setError(null);
    try {
      setPayloads(await fetchPayload());
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Erro ao buscar mesas");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPayload();
  }, []);

  const filteredPayload = payloads
    .filter((p) => {
      if (statusFilter === "livres") return !isOccupied(p);
      if (statusFilter === "ocupadas") return isOccupied(p);
      return true;
    })
    .sort((a, b) => a.idTable - b.idTable);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSavingTables(true);

    try {
      await saveTables(formTables);
      setFormTables(EMPTY_FORM);
      await loadPayload();
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Erro ao salvar mesa");
    } finally {
      setSavingTables(false);
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setFormTables({ ...formTables, [e.target.name]: e.target.value });
  }

  async function handleDelete(payload: Payload) {
    if (!window.confirm(`Deseja excluir a mesa ${payload.idTable}?`)) return;

    try {
      await deleteTable(payload.idTable);
      setPayloads((prev) => prev.filter((p) => p.idTable !== payload.idTable));
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Erro ao excluir mesa");
    }
  }

  async function handlePay(payload: Payload) {
    const confirmed = window.confirm(
      `Confirmar pagamento da mesa ${payload.idTable}?\n` +
        `Total: ${showAccount(payload)}`
    );
    if (!confirmed) return;

    setModalAction("pay");
    try {
      await payTable(payload.idTable);
      // sucesso: o botão muda para verde "Pago"
      setPaidTables((prev) =>
        prev.includes(payload.idTable) ? prev : [...prev, payload.idTable]
      );
      await loadPayload(); // recarrega; o modal continua aberto com os dados novos
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Erro ao pagar a conta");
    } finally {
      setModalAction(null);
    }
  }

  async function handleRelease(payload: Payload) {
    const confirmed = window.confirm(
      `Liberar a mesa ${payload.idTable}? Todos os itens dela serão apagados.`
    );
    if (!confirmed) return;

    setModalAction("release");
    try {
      await releaseTable(payload.idTable);
      setPaidTables((prev) => prev.filter((id) => id !== payload.idTable));
      setSelectedTable(null); // fecha o modal
      await loadPayload(); // recarrega: a mesa volta como LIVRE
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Erro ao liberar mesa");
    } finally {
      setModalAction(null);
    }
  }

  return (
    <main className="tables-container">
      <div className="tables">
        <form onSubmit={handleSave}>
          <div className="tables-id-body">
            <label htmlFor="idTable">ID</label>
            <input
              id="idTable"
              className="input"
              type="number"
              name="idTable"
              min="0"
              value={formTables.idTable}
              onChange={handleChange}
              required
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingTables}
            >
              {savingTables ? "Salvando..." : "Cadastrar"}
            </button>
          </div>
        </form>
      </div>

      <header className="tables-header">
        <h1>🍴 Mesas do Restaurante</h1>

        <div className="tables-filter">
          {(["todas", "livres", "ocupadas"] as StatusFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              className={`tables-filter-btn ${
                statusFilter === f ? "tables-filter-active" : ""
              }`}
              onClick={() => setStatusFilter(f)}
            >
              {f === "todas" ? "Todas" : f === "livres" ? "Livres" : "Ocupadas"}
            </button>
          ))}
        </div>

        <div className="tables-legend">
          <span>
            <i className="legend-dot livre-dot"></i>
            Livre
          </span>

          <span>
            <i className="legend-dot occupied-dot"></i>
            Ocupado
          </span>
        </div>
      </header>

      {loading && <p className="tables-message">Carregando mesas...</p>}

      {error && <p className="tables-message tables-error">{error}</p>}

      {!loading && !error && filteredPayload.length === 0 && (
        <p className="tables-message">Não há mesas disponíveis.</p>
      )}

      {!loading && !error && (
        <div className="tables-grid">
          {filteredPayload.map((payload) => {
            const occupied = isOccupied(payload);

            return (
              <article
                key={payload.id ?? payload.idTable}
                className={`tables-card ${
                  occupied ? "tables-card-occupied" : "tables-card-free"
                }`}
                onClick={() => setSelectedTable(payload)}
              >
                <h2 className="tables-id">
                  Mesa {String(payload.idTable).padStart(2, "0")}
                  {!occupied && (
                    <button
                      className="btn-excluir"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(payload);
                      }}
                      aria-label={`Excluir mesa ${payload.idTable}`}
                    >
                      🗑️
                    </button>
                  )}
                </h2>

                {occupied && (
                  <div className="tables-account">
                    <span>Valor da conta:</span>

                    <strong>{showAccount(payload)}</strong>
                  </div>
                )}

                <div
                  className={`tables-status ${
                    occupied ? "status-occupied" : "status-free"
                  }`}
                >
                  <span className="status-icon">{occupied ? "✕" : "✓"}</span>

                  <span>{occupied ? STATE.OCUPADO : STATE.LIVRE}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedTable && (
        <div className="modal-overlay" onClick={() => setSelectedTable(null)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="modal-header">
              <h2>Mesa {String(selectedTable.idTable).padStart(2, "0")}</h2>
              <button
                className="modal-close"
                onClick={() => setSelectedTable(null)}
                aria-label="Fechar"
              >
                ✕
              </button>
            </header>

            {getProducts(selectedTable).length === 0 ? (
              <p className="modal-empty">Nenhum produto nesta mesa.</p>
            ) : (
              <ul className="modal-list">
                {getProducts(selectedTable).map((product, index) => {
                  const { name, price, quantity } = describeProduct(product);
                  return (
                    <li key={index} className="modal-item">
                      <span className="modal-item-name">{name}</span>

                      <span className="modal-item-quantity">
                        Qtd: {quantity}
                      </span>

                      <span className="modal-item-price-unit">
                        Preço Unit: {formatBRL(price)}
                      </span>

                      <span className="modal-item-price">
                        Preço: {formatBRL(price * quantity)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            {isOccupied(selectedTable) && (
              <footer className="modal-footer">
                <div className="modal-total">
                  <span>Total da conta:</span>
                  <strong>{showAccount(selectedTable)}</strong>
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className={`btn btn-pay ${
                      paidTables.includes(selectedTable.idTable) ? "btn-paid" : ""
                    }`}
                    disabled={
                      modalAction !== null ||
                      paidTables.includes(selectedTable.idTable)
                    }
                    onClick={() => handlePay(selectedTable)}
                  >
                    {modalAction === "pay"
                      ? "Pagando..."
                      : paidTables.includes(selectedTable.idTable)
                      ? "✅ Pago"
                      : "💳 Pagar"}
                  </button>

                  <button
                    type="button"
                    className="btn btn-release"
                    disabled={modalAction !== null}
                    onClick={() => handleRelease(selectedTable)}
                  >
                    {modalAction === "release" ? "Liberando..." : "🧹 Liberar mesa"}
                  </button>
                </div>
              </footer>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default TablesBar;