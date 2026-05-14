import axios, { AxiosInstance } from "axios";

export interface DashboardCreateResult {
  id: number;
  uid: string;
  url: string;
  status: string;
  slug: string;
}

export interface Datasource {
  id: number;
  uid: string;
  name: string;
  type: string;
  url: string;
}

export class GrafanaClient {
  private http: AxiosInstance;
  private baseUrl: string;

  constructor(baseUrl: string, token: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.http = axios.create({
      baseURL: this.baseUrl,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });
  }

  async listDatasources(): Promise<Datasource[]> {
    const { data } = await this.http.get("/api/datasources");
    return data;
  }

  async getDatasourceByUid(uid: string): Promise<Datasource> {
    const { data } = await this.http.get(`/api/datasources/uid/${uid}`);
    return data;
  }

  async createDashboard(
    dashboard: Record<string, unknown>,
    folderId?: number
  ): Promise<DashboardCreateResult> {
    const { data } = await this.http.post("/api/dashboards/db", {
      dashboard: { ...dashboard, id: null },
      folderId,
      overwrite: true,
    });
    return data;
  }

  async getDashboard(uid: string): Promise<Record<string, unknown>> {
    const { data } = await this.http.get(`/api/dashboards/uid/${uid}`);
    return data;
  }

  async listDashboards(query?: string): Promise<Record<string, unknown>[]> {
    const { data } = await this.http.get("/api/search", {
      params: { type: "dash-db", query: query ?? "" },
    });
    return data;
  }

  async deleteDashboard(uid: string): Promise<void> {
    await this.http.delete(`/api/dashboards/uid/${uid}`);
  }

  async createFolder(title: string): Promise<{ id: number; uid: string; title: string }> {
    const { data } = await this.http.post("/api/folders", { title });
    return data;
  }

  buildDashboardUrl(relativeUrl: string): string {
    return `${this.baseUrl}${relativeUrl}`;
  }
}
