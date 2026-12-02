import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePageContext } from "vike-react/usePageContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit, Trash2, Layers, Grid2X2, Eye, EyeOff, Info } from "lucide-react";
import { useFloors, useTables, useFloorStats } from "@/features/floor-plan/useFloorPlan";
import { useMyBusiness } from "@/features/business/useMyBusiness";
import { FloorPlanDesigner } from "@/features/floor-plan/components/FloorPlanDesigner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmAction } from "@/components/shared/ConfirmAction";
import { BatchCreateTableModal } from "@/components/management/floor-plan/BatchCreateTableModal";
import { useActionParam } from "@/hooks/use-action-param";
import { TableEmptyState } from "@/components/shared/EmptyState";
import { PrintQrCodesButton } from "@/components/qr/PrintQrCodesButton";
import { DownloadTableQrButton } from "@/components/qr/DownloadTableQrButton";

const getTableStatusLabel = (t: any, status: string): string =>
    t(`floor_plan.table_status.${status}`, { defaultValue: status });

const TABLE_STATUS_BADGE_CLASS: Record<string, string> = {
    available: "bg-emerald-50 text-emerald-700 border-emerald-200",
    occupied: "bg-red-50 text-red-700 border-red-200",
    reserved: "bg-amber-50 text-amber-700 border-amber-200",
    cleaning: "bg-slate-100 text-slate-700 border-slate-300",
    out_of_service: "bg-slate-100 text-slate-500 border-slate-300",
};

const FloorPlanPage: React.FC = () => {
    const { t } = useTranslation("management");
    const { routeParams } = usePageContext();
    const businessId = routeParams.id;

    const { myBusinessFullDetails } = useMyBusiness(businessId);

    const {
        floors,
        fetchingFloors,
        createFloor,
        updateFloor,
        deleteFloor
    } = useFloors(businessId);

    const {
        tables,
        fetchingTables,
        createTable,
        updateTable,
        deleteTable
    } = useTables(businessId);

    const { stats } = useFloorStats(businessId);

    // KAN-112: the Tables tab rendered `tables` in whatever order the API returned it
    // (effectively creation order), not by table number. localeCompare's numeric mode sorts
    // "10" after "9" (not after "1") and still works if a table's number is non-numeric
    // (e.g. "A2").
    const sortedTables = useMemo(
        () =>
            [...(tables ?? [])].sort((a: any, b: any) =>
                String(a.number ?? "").localeCompare(String(b.number ?? ""), undefined, { numeric: true, sensitivity: "base" })
            ),
        [tables]
    );

    const [floorModalOpen, setFloorModalOpen] = useState(false);
    const [tableModalOpen, setTableModalOpen] = useState(false);
    const [editingFloor, setEditingFloor] = useState<any>(null);
    const [editingTable, setEditingTable] = useState<any>(null);
    const [batchModalOpen, setBatchModalOpen] = useState(false);
    const [bannerDismissed, setBannerDismissed] = useState(false);

    // Drives both the tables empty state and the guard below: you cannot
    // meaningfully add a table before there's a room to put it in.
    const hasNoFloors = !fetchingFloors && (floors?.length ?? 0) === 0;

    const {
        batchCreateTables,
        isBatchCreatingTables
    } = useTables(businessId);

    const [floorForm, setFloorForm] = useState({ name: "", description: "", order: 0, isPublished: false });
    const [tableForm, setTableForm] = useState({
        name: "",
        number: 1,
        capacity: 2,
        floorId: "",
        position: { x: 0, y: 0, shape: "circle" as "circle" | "square" | "rectangle" }
    });

    const handleOpenCreateFloor = () => {
        setEditingFloor(null);
        setFloorForm({ name: "", description: "", order: floors?.length || 0, isPublished: false });
        setFloorModalOpen(true);
    };

    const handleEditFloor = (floor: any) => {
        setEditingFloor(floor);
        setFloorForm({ name: floor.name, description: floor.description || "", order: floor.order, isPublished: floor.isPublished ?? false });
        setFloorModalOpen(true);
    };

    const handleSaveFloor = async () => {
        if (editingFloor) {
            updateFloor({ floorId: editingFloor.id, data: floorForm });
        } else {
            createFloor(floorForm);
        }
        setFloorModalOpen(false);
    };

    const handleOpenCreateTable = () => {
        setEditingTable(null);
        const maxNumber = tables?.reduce((max: number, t: any) => Math.max(max, t.number || 0), 0) || 0;
        setTableForm({
            name: "",
            number: maxNumber + 1,
            capacity: 2,
            floorId: floors?.[0]?.id || "",
            position: { x: 0, y: 0, shape: "circle" }
        });
        setTableModalOpen(true);
    };

    // Easy View deep links: ?action=add-table | add-many | add-floor.
    // handleOpenCreateTable derives the next table number and a default floor
    // from already-fetched data, so this waits for both queries — firing it
    // early would open the dialog with no floor selected.
    const deepLinkAction = useActionParam(["add-table", "add-many", "add-floor"]);
    useEffect(() => {
        if (!deepLinkAction) return;
        if (deepLinkAction === "add-floor") {
            handleOpenCreateFloor();
            return;
        }
        if (fetchingFloors || fetchingTables) return;
        // Both table dialogs need a room to assign to. Arriving here with none
        // would open a dialog with an empty, unselectable floor picker, so send
        // them to the room dialog — the same thing the empty state offers.
        if (hasNoFloors) {
            handleOpenCreateFloor();
            return;
        }
        if (deepLinkAction === "add-table") handleOpenCreateTable();
        else if (deepLinkAction === "add-many") setBatchModalOpen(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [deepLinkAction, fetchingFloors, fetchingTables, hasNoFloors]);

    const handleEditTable = (table: any) => {
        setEditingTable(table);
        setTableForm({
            name: table.name,
            number: table.number || 1,
            capacity: table.capacity,
            floorId: table.floorId,
            position: table.position || { x: 0, y: 0, shape: "circle" }
        });
        setTableModalOpen(true);
    };

    const handleSaveTable = async () => {
        if (editingTable) {
            updateTable({ tableId: editingTable.id, data: tableForm });
        } else {
            createTable(tableForm);
        }
        setTableModalOpen(false);
    };

    return (
        <div className="space-y-6">
            {myBusinessFullDetails && !myBusinessFullDetails.enableFloorPlanView && !bannerDismissed && (
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2 sm:items-center rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200">
                    <Info className="h-4 w-4 shrink-0" />
                    <span>{t("floor_plan.disabled_banner.message")}</span>
                    <a
                        href={`/manage/${routeParams.id}/owner/settings?section=floor-plan`}
                        className="font-semibold underline underline-offset-2 hover:text-blue-900 dark:hover:text-blue-100 whitespace-nowrap"
                    >
                        {t("floor_plan.disabled_banner.go_to_settings")}
                    </a>
                    <button
                        className="ml-auto text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200"
                        onClick={() => setBannerDismissed(true)}
                    >
                        ✕
                    </button>
                </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t("floor_plan.page_heading")}</h1>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={handleOpenCreateFloor} className="gap-2">
                        <Layers className="w-4 h-4" />
                        {t("floor_plan.add_floor")}
                    </Button>
                    <Button onClick={handleOpenCreateTable} className="gap-2">
                        <Grid2X2 className="w-4 h-4" />
                        {t("floor_plan.add_table")}
                    </Button>
                    <Button variant="outline" onClick={() => setBatchModalOpen(true)} className="gap-2">
                        <Grid2X2 className="w-4 h-4" />
                        {t("floor_plan.batch_create")}
                    </Button>
                    <PrintQrCodesButton businessId={businessId} floors={floors || []} />
                </div>
            </div>

            <Separator />

            <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm">
                    <span className="text-muted-foreground">{t("floor_plan.stats.total_floors")}</span>
                    <span className="font-semibold">{stats?.total ?? 0}</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm">
                    <span className="text-muted-foreground">{t("floor_plan.stats.published")}</span>
                    <span className="font-semibold text-green-600">{stats?.published ?? 0}</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm">
                    <span className="text-muted-foreground">{t("floor_plan.stats.unpublished")}</span>
                    <span className="font-semibold text-muted-foreground">{stats?.unpublished ?? 0}</span>
                </div>
            </div>

            <Tabs defaultValue="floors" className="w-full">
                <TabsList className="max-w-full justify-start overflow-x-auto">
                    <TabsTrigger value="floors">{t("floor_plan.floors")}</TabsTrigger>
                    <TabsTrigger value="tables">{t("floor_plan.tables")}</TabsTrigger>
                    <TabsTrigger value="designer">{t("floor_plan.designer")}</TabsTrigger>
                </TabsList>

                <TabsContent value="designer" className="pt-4 h-[calc(100vh-210px)] min-h-[520px]">
                    <FloorPlanDesigner />
                </TabsContent>

                <TabsContent value="floors">
                    <Card>
                        <CardHeader>
                            <CardTitle>{t("floor_plan.floors")}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t("inventory_management.table.name")}</TableHead>
                                        <TableHead>{t("inventory_management.form.description")}</TableHead>
                                        <TableHead>{t("floor_plan.status")}</TableHead>
                                        <TableHead className="text-right">{t("shared.actions.all")}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {fetchingFloors ? (
                                        <TableRow><TableCell colSpan={4} className="text-center">{t("floor_plan.loading")}</TableCell></TableRow>
                                    ) : floors?.length === 0 ? (
                                        <TableEmptyState
                                            colSpan={4}
                                            title={t("simple_mode.empty.floors.title")}
                                            description={t("simple_mode.empty.floors.description")}
                                            action={{
                                                label: t("simple_mode.actions.floor_plan.add_floor"),
                                                icon: Plus,
                                                onClick: handleOpenCreateFloor,
                                            }}
                                        />
                                    ) : (
                                        floors?.map((floor: any) => (
                                            <TableRow key={floor.id}>
                                                <TableCell className="font-medium">{floor.name}</TableCell>
                                                <TableCell>{floor.description || "-"}</TableCell>
                                                <TableCell>
                                                    {floor.isPublished ? (
                                                        <Badge variant="default">{t("floor_plan.stats.published")}</Badge>
                                                    ) : (
                                                        <Badge variant="secondary">{t("floor_plan.draft")}</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <Button
                                                            size="icon"
                                                            variant="ghost"
                                                            aria-label={floor.isPublished ? t("floor_plan.unpublish_floor") : t("floor_plan.publish_floor")}
                                                            onClick={() => updateFloor({ floorId: floor.id, data: { isPublished: !floor.isPublished } })}
                                                        >
                                                            {floor.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                        </Button>
                                                        <Button size="icon" variant="ghost" aria-label={t("floor_plan.edit_floor")} onClick={() => handleEditFloor(floor)}>
                                                            <Edit className="w-4 h-4" />
                                                        </Button>
                                                        <ConfirmAction onConfirm={() => deleteFloor(floor.id)}>
                                                            <Button size="icon" variant="ghost" className="text-destructive" aria-label={t("floor_plan.delete_floor")}>
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        </ConfirmAction>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="tables">
                    <Card>
                        <CardHeader>
                            <CardTitle>{t("floor_plan.tables")}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t("floor_plan.number")}</TableHead>
                                        <TableHead>{t("inventory_management.table.name")}</TableHead>
                                        <TableHead>{t("floor_plan.capacity")}</TableHead>
                                        <TableHead>{t("floor_plan.title")}</TableHead>
                                        <TableHead>{t("floor_plan.status")}</TableHead>
                                        <TableHead className="text-right">{t("shared.actions.all")}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {fetchingTables ? (
                                        <TableRow><TableCell colSpan={6} className="text-center">{t("floor_plan.loading")}</TableCell></TableRow>
                                    ) : tables?.length === 0 ? (
                                        // A table has to belong to a room, and "Add a table" with no
                                        // rooms opens a dialog with nothing to pick. Send them to the
                                        // step that actually unblocks them instead.
                                        hasNoFloors ? (
                                            <TableEmptyState
                                                colSpan={6}
                                                title={t("simple_mode.empty.tables_no_room.title")}
                                                description={t("simple_mode.empty.tables_no_room.description")}
                                                action={{
                                                    label: t("simple_mode.actions.floor_plan.add_floor"),
                                                    icon: Plus,
                                                    onClick: handleOpenCreateFloor,
                                                }}
                                            />
                                        ) : (
                                            <TableEmptyState
                                                colSpan={6}
                                                title={t("simple_mode.empty.tables.title")}
                                                description={t("simple_mode.empty.tables.description")}
                                                action={{
                                                    label: t("simple_mode.actions.floor_plan.add_table"),
                                                    icon: Plus,
                                                    onClick: handleOpenCreateTable,
                                                }}
                                                secondaryAction={{
                                                    label: t("simple_mode.actions.floor_plan.add_many"),
                                                    onClick: () => setBatchModalOpen(true),
                                                }}
                                            />
                                        )
                                    ) : (
                                        sortedTables.map((table: any) => (
                                            <TableRow key={table.id}>
                                                <TableCell>{table.number || "-"}</TableCell>
                                                <TableCell className="font-medium">{table.name}</TableCell>
                                                <TableCell>{table.capacity}</TableCell>
                                                <TableCell>{floors?.find((f: any) => f.id === table.floorId)?.name || "-"}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={TABLE_STATUS_BADGE_CLASS[table.status] ?? ""}>
                                                        {getTableStatusLabel(t, table.status)}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-2">
                                                        {table.status === "cleaning" && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => updateTable({ tableId: table.id, data: { status: "available" } })}
                                                            >
                                                                {t("floor_plan.mark_available")}
                                                            </Button>
                                                        )}
                                                        <DownloadTableQrButton businessId={businessId} tableId={table.id} tableName={table.name} />
                                                        <Button size="icon" variant="ghost" aria-label={t("floor_plan.edit_table")} onClick={() => handleEditTable(table)}>
                                                            <Edit className="w-4 h-4" />
                                                        </Button>
                                                        <ConfirmAction onConfirm={() => deleteTable(table.id)}>
                                                            <Button size="icon" variant="ghost" className="text-destructive" aria-label={t("floor_plan.delete_table")}>
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        </ConfirmAction>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Floor Modal */}
            <Dialog open={floorModalOpen} onOpenChange={setFloorModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingFloor ? t("floor_plan.edit_floor") : t("floor_plan.add_floor")}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>{t("inventory_management.table.name")}</Label>
                            <Input value={floorForm.name} onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label>{t("inventory_management.form.description")}</Label>
                            <Input value={floorForm.description} onChange={(e) => setFloorForm({ ...floorForm, description: e.target.value })} />
                        </div>
                        <div className="flex items-center justify-between py-2">
                            <div className="space-y-0.5">
                                <Label>{t("floor_plan.stats.published")}</Label>
                                <p className="text-xs text-muted-foreground">{t("floor_plan.published_hint")}</p>
                            </div>
                            <Switch
                                checked={floorForm.isPublished}
                                onCheckedChange={(val) => setFloorForm({ ...floorForm, isPublished: val })}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setFloorModalOpen(false)}>{t("shared.actions.cancel")}</Button>
                        <Button onClick={handleSaveFloor}>{t("shared.actions.save")}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Table Modal */}
            <Dialog open={tableModalOpen} onOpenChange={setTableModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editingTable ? t("floor_plan.edit_table") : t("floor_plan.add_table")}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>{t("inventory_management.table.name")}</Label>
                                <Input value={tableForm.name} onChange={(e) => setTableForm({ ...tableForm, name: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label>{t("floor_plan.table_number")}</Label>
                                <Input
                                    type="number"
                                    value={tableForm.number}
                                    onChange={(e) => setTableForm({ ...tableForm, number: parseInt(e.target.value) || 0 })}
                                />
                                {tables?.some((tbl: any) => tbl.number === tableForm.number && tbl.id !== editingTable?.id) && (
                                    <p className="text-[10px] text-amber-600 font-medium">{t("floor_plan.duplicate_number_warning")}</p>
                                )}
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>{t("floor_plan.capacity")}</Label>
                            <Input type="number" value={tableForm.capacity} onChange={(e) => setTableForm({ ...tableForm, capacity: Number(e.target.value) })} />
                        </div>
                        <div className="space-y-2">
                            <Label>{t("floor_plan.title")}</Label>
                            <Select value={tableForm.floorId} onValueChange={(val) => setTableForm({ ...tableForm, floorId: val })}>
                                <SelectTrigger>
                                    <SelectValue placeholder={t("floor_plan.select_floor_placeholder")} />
                                </SelectTrigger>
                                <SelectContent>
                                    {floors?.map((f: any) => (
                                        <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>{t("floor_plan.shape")}</Label>
                                <Select value={tableForm.position.shape} onValueChange={(val: any) => setTableForm({ ...tableForm, position: { ...tableForm.position, shape: val } })}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="circle">{t("floor_plan.shapes.circle")}</SelectItem>
                                        <SelectItem value="square">{t("floor_plan.shapes.square")}</SelectItem>
                                        <SelectItem value="rectangle">{t("floor_plan.shapes.rectangle")}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setTableModalOpen(false)}>{t("shared.actions.cancel")}</Button>
                        <Button onClick={handleSaveTable}>{t("shared.actions.save")}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <BatchCreateTableModal
                isOpen={batchModalOpen}
                onClose={() => setBatchModalOpen(false)}
                floors={floors || []}
                existingTables={tables || []}
                onBatchCreate={batchCreateTables}
                isCreating={isBatchCreatingTables}
            />
        </div>
    );
};

export default FloorPlanPage;
