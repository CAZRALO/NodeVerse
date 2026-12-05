import { useSettingsStore, type Locale } from '../store/useSettingsStore';

export interface TranslationSchema {
  app: {
    name: string;
    subtitle: string;
    loadingDb: string;
    loading3d: string;
    dbWarningPrefix: string;
    closeMemoryWarning: string;
  };
  topBar: {
    viewSwitchAria: string;
    view2d: string;
    view3d: string;
    viewForum: string;
    searchPlaceholder: string;
    searchMobilePlaceholder: string;
    searchAria: string;
    searchMobileAria: string;
    openMobileSearch: string;
    clearSearch: string;
    syncOffline: string;
    syncing: string;
    synced: string;
    syncError: string;
    syncLocal: string;
    syncTooltip: string;
    syncAriaPrefix: string;
    syncCloudsCount: (count: number) => string;
    jsonButton: string;
    jsonTooltip: string;
    jsonAria: string;
    shareButton: string;
    shareTooltip: string;
    shareAria: string;
    signInButton: string;
    accountTooltip: string;
    accountAria: string;
    inspectorTooltip: string;
    inspectorAria: string;
    helpTooltip: string;
    helpAria: string;
    switchToLight: string;
    switchToDark: string;
    languageAria: string;
    moreActions: string;
    toggleVaultDrawer: string;
    aiStudio: string;
    aiStudioTooltip: string;
  };
  toolbar: {
    desktopAria: string;
    tabletAria: string;
    mobileNavAria: string;
    mobileToolbarAria: string;
    groupCreateSelect: string;
    groupLayout: string;
    groupBackupSync: string;
    groupQuickActions: string;
    groupLayoutDetails: string;
    addNode: string;
    addNodeShort: string;
    addNodeMobileShort: string;
    addChild: string;
    addChildTooltip: string;
    lasso: string;
    lassoShort: string;
    lassoTooltip: string;
    lassoTabletTooltip: string;
    groupSelected: string;
    groupSelectedTooltip: string;
    groupShort: string;
    layoutLr: string;
    layoutLrTooltip: string;
    layoutTb: string;
    layoutTbTooltip: string;
    layoutShort: string;
    fitView: string;
    exportImport: string;
    cloudSync: string;
    details: string;
    openDetailsAria: string;
  };
  canvas2d: {
    hint: string;
    lassoPrompt: string;
    editNodeTitleAria: string;
    hasNotesTitle: string;
    hasNotesAria: string;
    addChildAria: (title: string) => string;
    addLabelPill: string;
    editEdgeLabelTooltip: string;
    disconnectTooltip: string;
    disconnectAria: string;
    expandGroup: string;
    expandGroupAria: (name: string) => string;
    collapseGroup: string;
    collapseGroupAria: (name: string) => string;
    ungroup: string;
    ungroupAria: (name: string) => string;
    editGroupNameAria: string;
    collapsedCount: (count: number) => string;
    groupBadge: string;
    multiSelectAria: string;
    selectedCount: (count: number) => string;
    batchGroup: string;
    batchColorAria: (color: string) => string;
    batchColorTitle: (color: string) => string;
    deleteSelected: string;
    clearSelection: string;
    rootBadge: string;
    edgeOrganic: string;
    edgeStep: string;
    edgeStyleTooltip: string;
    gridDots: string;
    gridLines: string;
    gridNone: string;
    gridCycleTooltip: string;
    focusMode: string;
    focusModeTooltip: string;
    collapseAllGroups: string;
    expandAllGroups: string;
    zoomFitTooltip: string;
    nodeToolbarAria: string;
    quickChild: string;
    quickSibling: string;
    quickFocus: string;
    quickRename: string;
    quickDelete: string;
    childrenCountTooltip: (count: number) => string;
    linksCountTooltip: (count: number) => string;
  };
  canvas3d: {
    ariaLabel: string;
    webglLostTitle: string;
    webglLostDesc: string;
    backTo2d: string;
    fitAll: string;
    labels3d: string;
    groupsCount: (count: number) => string;
    clearFocus: (neighbors: number) => string;
    legendTitle: string;
    hint: string;
    layoutForce: string;
    layoutRadial: string;
    layoutTree: string;
    layoutSwitchAria: string;
    autoOrbit: string;
    autoOrbitTooltip: string;
    bubbles: string;
    bubblesTooltip: string;
    legendHint: string;
    clearGroupFocus: (name: string) => string;
    hoverConnections: (count: number) => string;
    hoverClickHint: string;
    inspectAction: string;
  };
  inspector: {
    panelAria: string;
    nodeHeader: string;
    edgeHeader: string;
    groupHeader: string;
    multiHeader: (count: number) => string;
    overviewHeader: string;
    closeSheetAria: string;
    closeDrawerAria: string;
    multiSelectDesc: (count: number) => string;
    groupIntoOne: string;
    statsNodes: string;
    statsEdges: string;
    statsGroups: string;
    quickTipsTitle: string;
    quickTips: [string, string, string, string, string];
    existingGroups: string;
    groupCollapsed: string;
    groupOpen: string;
  };
  nodeInspector: {
    titleLabel: string;
    colorLabel: string;
    customColor: string;
    customColorAria: string;
    selectColorAria: (color: string) => string;
    groupLabel: string;
    noGroup: string;
    tagsLabel: string;
    tagPlaceholder: string;
    addTagAria: string;
    removeTagAria: (tag: string) => string;
    notesLabel: string;
    tabEdit: string;
    tabPreview: string;
    notesPlaceholder: string;
    emptyMarkdown: string;
    addChild: string;
    addSibling: string;
    flyToNode: string;
    deleteNode: string;
  };
  edgeInspector: {
    connectionLabel: string;
    labelField: string;
    labelPlaceholder: string;
    quickLabels: [string, string, string, string, string];
    styleLabel: string;
    styleHierarchy: string;
    styleRelation: string;
    directionLabel: string;
    dirNone: string;
    dirForward: string;
    dirBoth: string;
    colorLabel: string;
    selectColorAria: (color: string) => string;
    disconnectBtn: string;
  };
  groupInspector: {
    nameLabel: string;
    colorLabel: string;
    selectColorAria: (color: string) => string;
    expandBtn: (count: number) => string;
    collapseBtn: string;
    membersLabel: (count: number) => string;
    noMembers: string;
    ungroupBtn: string;
    deleteGroupBtn: string;
  };
  modal: {
    closeAria: string;
  };
  exportModal: {
    title: string;
    exportHeading: string;
    exportDesc: (nodes: number, edges: number, groups: number) => string;
    downloadBtn: string;
    copyBtn: string;
    copiedBtn: string;
    clipboardError: string;
    importHeading: string;
    chooseFile: string;
    pastePlaceholder: string;
    replaceMode: string;
    mergeMode: string;
    importBtn: string;
    fileTooLarge: string;
  };
  syncModal: {
    title: string;
    statusOffline: string;
    statusConnected: (email: string) => string;
    statusLocal: string;
    lastSync: (time: string) => string;
    localFirstDesc: string;
    syncBtn: string;
    configHeading: string;
    copySql: string;
    copiedSql: string;
    sqlCopyError: string;
    urlLabel: string;
    keyLabel: string;
    schemaHintPrefix: string;
    schemaHintSuffix: string;
    saveConfigBtn: string;
    configSaved: string;
    invalidUrl: string;
    saveConfigError: string;
    activeAccount: string;
    lwwNote: string;
    signOutBtn: string;
    accountHeading: string;
    loginTab: string;
    signupTab: string;
    emailPlaceholder: string;
    passwordPlaceholder: string;
    loginSubmit: string;
    signupSubmit: string;
    authError: string;
    cloudTitle: string;
    connectedClouds: (count: number) => string;
    syncAllBtn: string;
    providerNames: {
      google_drive: string;
      onedrive: string;
      wps_drive: string;
      dropbox: string;
      supabase: string;
    };
    driveConnected: string;
    driveAccountFallback: string;
    driveSyncFileLabel: string;
    driveAutoSync: string;
    driveDisconnect: string;
    driveOAuthHeading: string;
    driveClientIdLabel: string;
    driveClientIdPlaceholder: string;
    driveRedirectUriLabel: string;
    driveCopyRedirect: string;
    driveCopiedRedirect: string;
    driveConnectOAuthBtn: (name: string) => string;
    driveOrTokenHeading: string;
    driveTokenPlaceholder: string;
    driveConnectTokenBtn: string;
    wpsModeLabel: string;
    wpsModeOpenApi: string;
    wpsModeWebDav: string;
    wpsEndpointLabel: string;
    wpsEndpointPlaceholder: string;
    driveHintGoogle: string;
    driveHintOneDrive: string;
    driveHintDropbox: string;
    driveHintWps: string;
    testConnectionBtn: string;
    testingConnection: string;
    fullResyncBtn: string;
    diagHeading: string;
    diagReachable: string;
    diagUnreachable: string;
    diagSchemaReady: string;
    diagSchemaOutdated: string;
    diagSchemaMissing: string;
    diagLatency: (ms: number) => string;
    diagAuthSignedIn: (email: string) => string;
    diagAuthGuest: string;
    diagMissingTables: (tables: string[]) => string;
    diagEnvHint: string;
    setupGuideToggle: string;
    setupSteps: string[];
    openSupabaseDashboard: string;
  };
  shortcutsModal: {
    title: string;
    items: Array<{ key: string; desc: string }>;
    footer: string;
  };
  errorBoundary: {
    fallbackTitle: string;
    title2d: string;
    title3d: string;
    unexpectedError: string;
    retry: string;
    backTo2d: string;
  };
  store: {
    defaultNodeTitle: string;
    defaultChildTitle: string;
    defaultSiblingTitle: string;
    defaultGroupName: (index: number) => string;
    switched3d: string;
    switched2d: string;
    switchedForum: string;
    postPublished: (title: string) => string;
    postCloned: (title: string) => string;
    shareImported: (title: string) => string;
    lassoOn: string;
    lassoOff: string;
    lassoHit: (count: number) => string;
    lassoMiss: string;
    nodeCreated: (title: string) => string;
    childAdded: (parentTitle: string) => string;
    nodesDeleted: (count: number) => string;
    edgeCreated: string;
    edgeDeleted: string;
    groupCreated: (count: number, name: string) => string;
    groupCollapsed: (name: string) => string;
    groupExpanded: (name: string) => string;
    groupAllCollapsed: string;
    groupAllExpanded: string;
    groupUngrouped: (name: string) => string;
    layoutApplied: (dir: 'LR' | 'TB') => string;
    importedReplace: (count: number) => string;
    importedMerge: (count: number) => string;
    syncSummary: (pushed: number, pulled: number) => string;
    signedOut: string;
    signupConfirmEmail: string;
    syncNeedConfig: string;
    syncNeedAuth: string;
    syncFailed: string;
    dbErrorMsg: (detail: string) => string;
  };
  authModal: {
    titleSignedOut: string;
    titleProfile: string;
    tabLogin: string;
    tabRegister: string;
    modeLocalBadge: string;
    modeCloudBadge: string;
    modeLocalDesc: string;
    modeCloudDesc: string;
    openSyncConfigBtn: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    handleLabel: string;
    handlePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    avatarColorLabel: string;
    bioLabel: string;
    bioPlaceholder: string;
    loginBtn: string;
    registerBtn: string;
    saveProfileBtn: string;
    profileSaved: string;
    signOutBtn: string;
    postsStat: string;
    receivedStat: string;
    sentStat: string;
    confirmEmailNotice: string;
    errInvalidEmail: string;
    errPasswordShort: string;
    errPasswordMismatch: string;
    errDisplayNameRequired: string;
    errHandleShort: string;
    errEmailExists: string;
    errHandleExists: string;
    errInvalidCredentials: string;
    errEmailNotConfirmed: string;
    errRateLimited: string;
    errNetwork: string;
    roles: {
      guest: string;
      user: string;
      admin: string;
    };
    guestModeTitle: string;
    guestModeDesc: string;
    presetAdminTitle: string;
    presetAdminDesc: string;
    presetAdminFillBtn: string;
    adminRolePanelTitle: string;
    adminRolePanelDesc: string;
    promoteAdminBtn: string;
    demoteUserBtn: string;
    primaryAdminLabel: string;
    errUnauthorizedRole: string;
    errCannotDemotePrimary: string;
    errCannotDemoteSelf: string;
  };
  forum: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    publishBtn: string;
    loginToPublish: string;
    sortLatest: string;
    sortPopular: string;
    sortMostCloned: string;
    categories: {
      all: string;
      tech: string;
      business: string;
      study: string;
      creative: string;
      personal: string;
    };
    emptyState: string;
    open2d: string;
    open3d: string;
    mergeToCanvas: string;
    viewDetails: string;
    likesCount: (count: number) => string;
    commentsCount: (count: number) => string;
    clonesCount: (count: number) => string;
    nodesStat: (count: number) => string;
    edgesStat: (count: number) => string;
    groupsStat: (count: number) => string;
    deletePost: string;
    commentsTitle: (count: number) => string;
    commentPlaceholder: string;
    sendComment: string;
    loginToComment: string;
    noComments: string;
    publishModalTitle: string;
    postTitleLabel: string;
    postTitlePlaceholder: string;
    postSummaryLabel: string;
    postSummaryPlaceholder: string;
    categoryLabel: string;
    tagsLabel: string;
    tagsPlaceholder: string;
    publishSubmit: string;
    outlineHeading: string;
    byAuthor: (name: string, handle: string) => string;
    adminBadge: string;
    guestBanner: string;
    adminModerationBanner: string;
    deleteComment: string;
  };
  shareModal: {
    title: string;
    tabShare: string;
    tabReceived: string;
    tabSent: string;
    mindmapTitleLabel: string;
    mindmapTitlePlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    permissionLabel: string;
    permView: string;
    permEdit: string;
    directShareHeading: string;
    recipientLabel: string;
    recipientPlaceholder: string;
    quickPickUsers: string;
    sendDirectBtn: string;
    linkShareHeading: string;
    createLinkBtn: string;
    copyLink: string;
    copiedLink: string;
    copyCode: string;
    copiedCode: string;
    portableLinkNote: string;
    publishToForumCta: string;
    openByCodeHeading: string;
    codeOrLinkPlaceholder: string;
    openBtn: string;
    noReceived: string;
    noSent: string;
    revokeBtn: string;
    openReplaceBtn: string;
    openMergeBtn: string;
    loginRequiredHint: string;
    signInNowBtn: string;
    shareSuccessMsg: (code: string) => string;
    shareRevokedMsg: string;
    shareNotFoundErr: string;
    toRecipient: (target: string) => string;
    publicLinkLabel: string;
  };
  incomingShare: {
    title: string;
    fromAuthor: (name: string, handle: string) => string;
    permissionView: string;
    permissionEdit: string;
    open2dReplace: string;
    open3dReplace: string;
    mergeCurrent: string;
    cancel: string;
  };
  vault: {
    panelAria: string;
    title: string;
    tabOutline: string;
    tabBoards: string;
    tabTags: string;
    filterPlaceholder: string;
    emptyOutline: string;
    isolatedSection: string;
    newBoard: string;
    newBoardPlaceholder: string;
    universe3d: string;
    noTags: string;
    clearTagFilter: string;
    collapseDrawer: string;
  };
  studio: {
    tabInspector: string;
    tabAiStudio: string;
    connectorsHubBtn: string;
    connectionsTitle: string;
    incomingEdges: string;
    outgoingEdges: string;
    wikilinkBacklinks: string;
    wikilinkRefs: string;
    noConnections: string;
    unlinkedBadge: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationSchema> = {
  vi: {
    app: {
      name: 'NodeVerse',
      subtitle: '2D Mindmap & 3D Graph',
      loadingDb: 'Đang nạp dữ liệu từ IndexedDB...',
      loading3d: 'Đang tải engine đồ thị 3D...',
      dbWarningPrefix: 'Không thể lưu vào IndexedDB',
      closeMemoryWarning: 'Đóng cảnh báo bộ nhớ',
    },
    topBar: {
      viewSwitchAria: 'Chuyển đổi chế độ xem 2D, 3D và Diễn đàn',
      view2d: '2D View',
      view3d: '3D View',
      viewForum: 'Diễn đàn',
      searchPlaceholder: 'Tìm node / tag...',
      searchMobilePlaceholder: 'Tìm node hoặc #tag (Enter để tới)...',
      searchAria: 'Tìm kiếm node hoặc tag',
      searchMobileAria: 'Tìm kiếm node trên di động',
      openMobileSearch: 'Mở tìm kiếm node',
      clearSearch: 'Xóa tìm kiếm',
      syncOffline: 'Offline',
      syncing: 'Đang đồng bộ',
      synced: 'Đã đồng bộ',
      syncError: 'Lỗi đồng bộ',
      syncLocal: 'Local-first',
      syncTooltip: 'Trạng thái đồng bộ Cloud',
      syncAriaPrefix: 'Trạng thái đồng bộ',
      syncCloudsCount: (count) => `${count} Cloud`,
      jsonButton: 'JSON',
      jsonTooltip: 'Xuất / Nhập JSON',
      jsonAria: 'Xuất hoặc nhập tệp JSON',
      shareButton: 'Chia sẻ',
      shareTooltip: 'Chia sẻ Mindmap với người dùng khác',
      shareAria: 'Mở hộp thoại chia sẻ Mindmap',
      signInButton: 'Đăng nhập',
      accountTooltip: 'Tài khoản & Hồ sơ cá nhân',
      accountAria: 'Mở tài khoản hoặc đăng nhập',
      inspectorTooltip: 'Bảng thuộc tính',
      inspectorAria: 'Mở bảng thuộc tính',
      helpTooltip: 'Phím tắt & Hướng dẫn',
      helpAria: 'Mở bảng phím tắt và hướng dẫn',
      switchToLight: 'Chuyển sang giao diện Sáng',
      switchToDark: 'Chuyển sang giao diện Tối',
      languageAria: 'Chuyển ngôn ngữ Tiếng Việt / English',
      moreActions: 'Tùy chọn khác',
      toggleVaultDrawer: 'Mở/ẩn thanh Outline & Vault',
      aiStudio: 'AI Studio',
      aiStudioTooltip: 'Mở trợ lý AI Studio bên cạnh sơ đồ',
    },
    toolbar: {
      desktopAria: 'Công cụ vẽ sơ đồ',
      tabletAria: 'Thanh công cụ Tablet',
      mobileNavAria: 'Điều hướng thao tác nhanh di động',
      mobileToolbarAria: 'Thanh công cụ di động',
      groupCreateSelect: 'Tạo và chọn node',
      groupLayout: 'Sắp xếp bố cục',
      groupBackupSync: 'Sao lưu và Đồng bộ',
      groupQuickActions: 'Thao tác nhanh',
      groupLayoutDetails: 'Bố cục & Chi tiết',
      addNode: 'Thêm Node mới',
      addNodeShort: 'Node',
      addNodeMobileShort: '+ Node',
      addChild: 'Thêm nhánh con',
      addChildTooltip: 'Thêm nhánh con (Tab)',
      lasso: 'Khoanh vùng chọn nhiều',
      lassoShort: 'Lasso',
      lassoTooltip: 'Khoanh vùng chọn nhiều (Lasso)',
      lassoTabletTooltip: 'Khoanh vùng Lasso (Bút/Cảm ứng)',
      groupSelected: 'Gom nhóm các node đang chọn',
      groupSelectedTooltip: 'Gom nhóm các node đang chọn (Ctrl+G)',
      groupShort: 'Gom nhóm',
      layoutLr: 'Tự động sắp xếp ngang',
      layoutLrTooltip: 'Tự động sắp xếp (Trái → Phải)',
      layoutTb: 'Tự động sắp xếp dọc',
      layoutTbTooltip: 'Tự động sắp xếp (Trên → Dưới)',
      layoutShort: 'Sắp xếp',
      fitView: 'Căn vừa màn hình',
      exportImport: 'Xuất / Nhập JSON',
      cloudSync: 'Đồng bộ Supabase Cloud',
      details: 'Chi tiết',
      openDetailsAria: 'Mở bảng chi tiết',
    },
    canvas2d: {
      hint: 'Double-click vùng trống để tạo node · Tab nhánh con · Enter ngang cấp · Giữ Shift kéo để chọn nhiều',
      lassoPrompt: 'Khoanh vùng các node cần gom nhóm (Esc để hủy)',
      editNodeTitleAria: 'Sửa tiêu đề node',
      hasNotesTitle: 'Có ghi chú Markdown',
      hasNotesAria: 'Có ghi chú',
      addChildAria: (title) => `Thêm nhánh con cho ${title}`,
      addLabelPill: '+ Nhãn',
      editEdgeLabelTooltip: 'Bấm để sửa nhãn mối quan hệ',
      disconnectTooltip: 'Tách rời liên kết (Delete)',
      disconnectAria: 'Cắt liên kết',
      expandGroup: 'Mở rộng nhóm',
      expandGroupAria: (name) => `Mở rộng nhóm ${name}`,
      collapseGroup: 'Thu gọn nhóm',
      collapseGroupAria: (name) => `Thu gọn nhóm ${name}`,
      ungroup: 'Bỏ nhóm',
      ungroupAria: (name) => `Bỏ nhóm ${name}`,
      editGroupNameAria: 'Sửa tên nhóm',
      collapsedCount: (count) => `${count} node đã thu gọn`,
      groupBadge: 'Nhóm',
      multiSelectAria: 'Hành động cho nhiều node đã chọn',
      selectedCount: (count) => `${count} node`,
      batchGroup: 'Gom nhóm',
      batchColorAria: (color) => `Đổi màu ${color} cho các node đang chọn`,
      batchColorTitle: (color) => `Đổi màu ${color}`,
      deleteSelected: 'Xóa',
      clearSelection: 'Bỏ chọn',
      rootBadge: 'Trung tâm',
      edgeOrganic: 'Cong mượt',
      edgeStep: 'Góc vuông',
      edgeStyleTooltip: 'Đổi kiểu dây nối Mindmap (Cong mượt / Góc vuông)',
      gridDots: 'Chấm',
      gridLines: 'Lưới',
      gridNone: 'Trống',
      gridCycleTooltip: 'Đổi nền canvas (Chấm → Lưới → Trống)',
      focusMode: 'Tập trung',
      focusModeTooltip: 'Làm mờ các nhánh không liên quan tới node đang chọn',
      collapseAllGroups: 'Thu gọn nhóm',
      expandAllGroups: 'Mở rộng nhóm',
      zoomFitTooltip: 'Thu phóng vừa màn hình',
      nodeToolbarAria: 'Thao tác nhanh cho node',
      quickChild: 'Con',
      quickSibling: 'Ngang',
      quickFocus: 'Tập trung nhánh',
      quickRename: 'Đổi tên (F2)',
      quickDelete: 'Xóa node',
      childrenCountTooltip: (count) => `${count} nhánh con`,
      linksCountTooltip: (count) => `${count} liên kết`,
    },
    canvas3d: {
      ariaLabel: 'Sơ đồ mối quan hệ 3D',
      webglLostTitle: 'WebGL Context tạm ngưng do giới hạn GPU',
      webglLostDesc: 'Bạn có thể chuyển về chế độ 2D Mindmap để tiếp tục làm việc không gián đoạn.',
      backTo2d: 'Quay về 2D View',
      fitAll: 'Toàn cảnh',
      labels3d: 'Nhãn 3D',
      groupsCount: (count) => `Nhóm (${count})`,
      clearFocus: (neighbors) => `Bỏ tập trung (${neighbors} liên kết)`,
      legendTitle: 'Cụm nhóm 3D',
      hint: 'Kéo để xoay · Cuộn để thu phóng · Bấm vào node để làm nổi bật & bay camera tới',
      layoutForce: 'Tự do',
      layoutRadial: 'Tỏa tròn',
      layoutTree: 'Cây 3D',
      layoutSwitchAria: 'Chọn bố cục đồ thị 3D',
      autoOrbit: 'Tự xoay',
      autoOrbitTooltip: 'Tự động xoay camera quanh đồ thị 3D',
      bubbles: 'Bong bóng nhóm',
      bubblesTooltip: 'Hiện / ẩn khối cầu bao quanh các nhóm 3D',
      legendHint: 'Bấm nhóm để tập trung',
      clearGroupFocus: (name) => `Đang xem nhóm: ${name}`,
      hoverConnections: (count) => `${count} kết nối`,
      hoverClickHint: 'Bấm vào node để bay tới & xem chi tiết',
      inspectAction: 'Mở chi tiết',
    },
    inspector: {
      panelAria: 'Bảng thuộc tính',
      nodeHeader: 'Thuộc tính Node',
      edgeHeader: 'Thuộc tính Liên kết',
      groupHeader: 'Thuộc tính Nhóm',
      multiHeader: (count) => `Đã chọn ${count} node`,
      overviewHeader: 'Tổng quan Sơ đồ',
      closeSheetAria: 'Đóng bảng chi tiết',
      closeDrawerAria: 'Đóng ngăn kéo thuộc tính',
      multiSelectDesc: (count) => `Bạn đang chọn ${count} node cùng lúc.`,
      groupIntoOne: 'Gom thành 1 nhóm',
      statsNodes: 'Nodes',
      statsEdges: 'Liên kết',
      statsGroups: 'Nhóm',
      quickTipsTitle: 'Mẹo thao tác nhanh',
      quickTips: [
        'Chạm đúp vùng trống để tạo node mới',
        'Bấm đúp vào node để sửa tên tại chỗ',
        'Kéo từ chấm tròn quanh node để nối dây',
        'Bấm vào dây nối để gán nhãn / đổi mũi tên',
        'Chuyển sang 3D View bất cứ lúc nào',
      ],
      existingGroups: 'Các nhóm hiện có',
      groupCollapsed: 'Thu gọn',
      groupOpen: 'Mở',
    },
    nodeInspector: {
      titleLabel: 'Tiêu đề Node',
      colorLabel: 'Màu sắc nổi bật',
      customColor: 'Tùy chỉnh',
      customColorAria: 'Chọn màu tùy chỉnh',
      selectColorAria: (color) => `Chọn màu ${color}`,
      groupLabel: 'Thuộc nhóm',
      noGroup: 'Không thuộc nhóm nào',
      tagsLabel: 'Thẻ (Tags)',
      tagPlaceholder: 'Thêm tag (Enter)...',
      addTagAria: 'Thêm tag',
      removeTagAria: (tag) => `Xóa tag ${tag}`,
      notesLabel: 'Ghi chú (Markdown)',
      tabEdit: 'Sửa',
      tabPreview: 'Xem',
      notesPlaceholder: 'Hỗ trợ # Tiêu đề, **in đậm**, *nghiêng*, `mã`, - danh sách...',
      emptyMarkdown: 'Chưa có ghi chú. Chuyển sang tab Sửa để nhập Markdown cơ bản.',
      addChild: 'Nhánh con',
      addSibling: 'Ngang cấp',
      flyToNode: 'Bay camera tới node này',
      deleteNode: 'Xóa Node này',
    },
    edgeInspector: {
      connectionLabel: 'Kết nối từ → đến',
      labelField: 'Nhãn mối quan hệ',
      labelPlaceholder: 'VD: tác động đến, thuộc về...',
      quickLabels: ['tác động đến', 'thuộc về', 'phụ thuộc', 'hỗ trợ', 'mở rộng'],
      styleLabel: 'Kiểu nét dây nối',
      styleHierarchy: 'Nét liền (Mindmap)',
      styleRelation: 'Nét đứt (Chéo)',
      directionLabel: 'Hướng mũi tên',
      dirNone: 'Không',
      dirForward: '1 chiều',
      dirBoth: '2 chiều',
      colorLabel: 'Màu dây nối',
      selectColorAria: (color) => `Chọn màu dây ${color}`,
      disconnectBtn: 'Cắt liên kết (Delete)',
    },
    groupInspector: {
      nameLabel: 'Tên Nhóm',
      colorLabel: 'Màu khung nhóm',
      selectColorAria: (color) => `Chọn màu nhóm ${color}`,
      expandBtn: (count) => `Mở rộng nhóm (${count} node)`,
      collapseBtn: 'Thu gọn thành 1 khối',
      membersLabel: (count) => `Thành viên (${count})`,
      noMembers: 'Nhóm chưa có node nào.',
      ungroupBtn: 'Bỏ nhóm (giữ lại các node)',
      deleteGroupBtn: 'Xóa nhóm & toàn bộ node',
    },
    modal: {
      closeAria: 'Đóng hộp thoại',
    },
    exportModal: {
      title: 'Xuất / Nhập dữ liệu JSON',
      exportHeading: 'Sao lưu (Export JSON)',
      exportDesc: (nodes, edges, groups) =>
        `Xuất toàn bộ ${nodes} node, ${edges} liên kết và ${groups} nhóm.`,
      downloadBtn: 'Tải file .JSON',
      copyBtn: 'Sao chép JSON',
      copiedBtn: 'Đã sao chép',
      clipboardError: 'Không thể truy cập clipboard. Hãy dùng nút Tải file JSON.',
      importHeading: 'Khôi phục / Nhập (Import JSON)',
      chooseFile: 'Chọn tệp .json',
      pastePlaceholder: 'Dán nội dung JSON vào đây hoặc chọn tệp .json...',
      replaceMode: 'Thay thế sơ đồ',
      mergeMode: 'Gộp thêm',
      importBtn: 'Nhập dữ liệu',
      fileTooLarge: 'Tệp JSON vượt quá giới hạn 5 MB.',
    },
    syncModal: {
      title: 'Đồng bộ Cloud (Supabase Realtime)',
      statusOffline: 'Đang Offline (Local-first IndexedDB)',
      statusConnected: (email) => `Đã kết nối: ${email}`,
      statusLocal: 'Chế độ Local-first (Chưa đăng nhập Cloud)',
      lastSync: (time) => `Đồng bộ gần nhất: ${time}`,
      localFirstDesc: 'Mọi thay đổi được lưu ngay vào IndexedDB với độ trễ bằng 0.',
      syncBtn: 'Đồng bộ',
      configHeading: '1. Cấu hình Supabase Project',
      copySql: 'Chép Schema SQL',
      copiedSql: 'Đã chép SQL',
      sqlCopyError: 'Không thể sao chép vào clipboard.',
      urlLabel: 'Supabase URL',
      keyLabel: 'Supabase Anon Key',
      schemaHintPrefix: 'Chạy',
      schemaHintSuffix: 'trong SQL Editor của project.',
      saveConfigBtn: 'Lưu cấu hình',
      configSaved: 'Đã lưu cấu hình Supabase cục bộ.',
      invalidUrl: 'Supabase URL phải bắt đầu bằng https:// (hoặc http://localhost khi dev).',
      saveConfigError: 'Không thể lưu cấu hình.',
      activeAccount: 'Tài khoản đang đồng bộ',
      lwwNote: 'Last-Write-Wins (updatedAt)',
      signOutBtn: 'Đăng xuất',
      accountHeading: '2. Tài khoản đồng bộ',
      loginTab: 'Đăng nhập',
      signupTab: 'Đăng ký',
      emailPlaceholder: 'Email',
      passwordPlaceholder: 'Mật khẩu (>= 6 ký tự)',
      loginSubmit: 'Đăng nhập & Đồng bộ ngay',
      signupSubmit: 'Tạo tài khoản mới',
      authError: 'Lỗi xác thực.',
      cloudTitle: 'Trung tâm Đồng bộ Cloud',
      connectedClouds: (count) =>
        count > 0 ? `${count} dịch vụ Cloud đang kết nối` : 'Chưa kết nối dịch vụ Cloud nào',
      syncAllBtn: 'Đồng bộ tất cả',
      providerNames: {
        google_drive: 'Google Drive',
        onedrive: 'OneDrive',
        wps_drive: 'WPS Drive',
        dropbox: 'Dropbox',
        supabase: 'Supabase',
      },
      driveConnected: 'Đã kết nối',
      driveAccountFallback: 'Tài khoản Cloud Drive',
      driveSyncFileLabel: 'Tệp đồng bộ',
      driveAutoSync: 'Tự động đồng bộ khi chỉnh sửa',
      driveDisconnect: 'Ngắt kết nối',
      driveOAuthHeading: 'Kết nối qua OAuth 2.0 (PKCE)',
      driveClientIdLabel: 'Client ID / App ID',
      driveClientIdPlaceholder: 'Dán OAuth Client ID của ứng dụng...',
      driveRedirectUriLabel: 'Redirect URI (thêm vào trang quản lý OAuth App)',
      driveCopyRedirect: 'Chép URI',
      driveCopiedRedirect: 'Đã chép',
      driveConnectOAuthBtn: (name) => `Kết nối ${name}`,
      driveOrTokenHeading: 'Hoặc kết nối nhanh bằng Access Token',
      driveTokenPlaceholder: 'Dán OAuth Access Token (Bearer)...',
      driveConnectTokenBtn: 'Kết nối bằng Token',
      wpsModeLabel: 'Chế độ WPS Drive',
      wpsModeOpenApi: 'WPS OpenAPI',
      wpsModeWebDav: 'WebDAV / Bridge',
      wpsEndpointLabel: 'WPS Endpoint URL (tùy chọn)',
      wpsEndpointPlaceholder: 'https://openapi.wps.cn hoặc URL WebDAV HTTPS',
      driveHintGoogle: 'Lưu tệp nodeverse-sync.json an toàn bằng quyền drive.file trên Google Drive của bạn.',
      driveHintOneDrive: 'Lưu riêng tư trong AppFolder (special/approot) trên Microsoft OneDrive.',
      driveHintDropbox: 'Lưu tại /nodeverse-sync.json trong Dropbox App Folder với PKCE.',
      driveHintWps: 'Hỗ trợ WPS OpenAPI v7 hoặc cổng WebDAV HTTPS để đồng bộ tệp nodeverse-sync.json.',
      testConnectionBtn: 'Kiểm tra kết nối & Schema',
      testingConnection: 'Đang kiểm tra...',
      fullResyncBtn: 'Đồng bộ lại toàn bộ',
      diagHeading: 'Kết quả chẩn đoán Database',
      diagReachable: 'Đã kết nối Supabase Server',
      diagUnreachable: 'Không thể kết nối tới Supabase',
      diagSchemaReady: 'Schema v2 đầy đủ (8 bảng + linked_board_id + RPC)',
      diagSchemaOutdated: 'Schema cũ (v1) — cần chạy lại supabase/schema.sql để nâng cấp',
      diagSchemaMissing: 'Chưa khởi tạo bảng trong SQL Editor',
      diagLatency: (ms) => `Độ trễ: ${ms}ms`,
      diagAuthSignedIn: (email) => `Phiên Auth: ${email}`,
      diagAuthGuest: 'Phiên Auth: Chưa đăng nhập (hãy đăng nhập ở mục 2 bên dưới)',
      diagMissingTables: (tables) => `Thiếu bảng: ${tables.join(', ')}`,
      diagEnvHint: 'Mẹo Production: có thể đặt sẵn VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong biến môi trường khi deploy (Vercel/.env).',
      setupGuideToggle: 'Hướng dẫn liên kết Database Supabase (4 bước)',
      setupSteps: [
        '1. Tạo project miễn phí tại supabase.com/dashboard, vào Project Settings → Data API & API Keys để lấy Project URL và anon public key.',
        '2. Nhấn "Chép Schema SQL" ở trên → mở SQL Editor trong Supabase Dashboard → dán toàn bộ script và nhấn Run.',
        '3. Vào Authentication → URL Configuration trên Supabase, thêm URL ứng dụng của bạn (vd: http://localhost:5173 hoặc domain Vercel) vào Site URL / Redirect URLs.',
        '4. Dán URL & Anon Key vào form trên → Lưu cấu hình → nhấn "Kiểm tra kết nối & Schema" → đăng ký/đăng nhập ở mục 2 để bật đồng bộ Realtime.',
      ],
      openSupabaseDashboard: 'Mở Supabase Dashboard',
    },
    shortcutsModal: {
      title: 'Phím tắt & Hướng dẫn nhanh',
      items: [
        { key: 'Ctrl / Cmd + K', desc: 'Mở Bảng lệnh nhanh (tìm node, chuyển bảng, chạy lệnh)' },
        { key: 'Ctrl / Cmd + Z / Shift+Z', desc: 'Hoàn tác (Undo) / Làm lại (Redo)' },
        { key: 'Ctrl / Cmd + C / V / D', desc: 'Sao chép / Dán / Nhân bản các node đang chọn' },
        { key: 'Double-click / Double-tap', desc: 'Tạo nhanh node mới tại vị trí trỏ chuột trên canvas' },
        { key: 'Double-click Node', desc: 'Chỉnh sửa tiêu đề trực tiếp tại chỗ (Inline Edit)' },
        { key: 'Tab', desc: 'Tạo node con mới và tự động nối dây nhánh Mindmap' },
        { key: 'Enter', desc: 'Tạo node ngang cấp với node đang chọn' },
        { key: 'Delete / Backspace', desc: 'Xóa các node đang chọn hoặc cắt dây liên kết' },
        { key: 'Shift + Kéo chuột', desc: 'Chọn nhiều node cùng lúc để gom nhóm' },
        { key: 'Ctrl / Cmd + G', desc: 'Gom các node đang chọn thành một Nhóm (Group)' },
        { key: 'F2', desc: 'Sửa tên node đang chọn' },
        { key: '← / → / Space', desc: 'Điều hướng slide khi đang ở Chế độ Trình chiếu' },
        { key: 'Esc', desc: 'Thoát Lasso / Trình chiếu / Hủy sửa tên / Bỏ chọn' },
      ],
      footer:
        'Dữ liệu được lưu tức thì vào IndexedDB (hoạt động không cần mạng) và tự động đồng bộ qua Supabase Realtime khi đăng nhập.',
    },
    errorBoundary: {
      fallbackTitle: 'Khung vẽ gặp sự cố hiển thị',
      title2d: 'Khung vẽ 2D gặp sự cố',
      title3d: 'Không thể khởi tạo đồ thị 3D WebGL',
      unexpectedError: 'Đã xảy ra lỗi không mong muốn khi hiển thị.',
      retry: 'Thử tải lại khung vẽ',
      backTo2d: 'Quay về 2D View',
    },
    store: {
      defaultNodeTitle: 'Ý tưởng mới',
      defaultChildTitle: 'Nhánh con mới',
      defaultSiblingTitle: 'Ý tưởng ngang cấp',
      defaultGroupName: (index) => `Nhóm ${index}`,
      switched3d: 'Đã chuyển sang chế độ đồ thị 3D',
      switched2d: 'Đã chuyển sang chế độ Mindmap 2D',
      switchedForum: 'Đã mở Diễn đàn Mindmap cộng đồng',
      postPublished: (title) => `Đã đăng "${title}" lên Diễn đàn Mindmap`,
      postCloned: (title) => `Đã nạp Mindmap "${title}" vào không gian làm việc`,
      shareImported: (title) => `Đã mở Mindmap được chia sẻ "${title}"`,
      lassoOn: 'Đã bật chế độ khoanh vùng Lasso',
      lassoOff: 'Đã tắt chế độ khoanh vùng Lasso',
      lassoHit: (count) => `Đã khoanh chọn ${count} node`,
      lassoMiss: 'Không có node nào trong vùng khoanh',
      nodeCreated: (title) => `Đã tạo node "${title}"`,
      childAdded: (parentTitle) => `Đã thêm nhánh con cho "${parentTitle}"`,
      nodesDeleted: (count) => `Đã xóa ${count} node`,
      edgeCreated: 'Đã tạo liên kết mới giữa hai node',
      edgeDeleted: 'Đã cắt liên kết',
      groupCreated: (count, name) => `Đã gom ${count} node vào "${name}"`,
      groupCollapsed: (name) => `Đã thu gọn nhóm "${name}"`,
      groupExpanded: (name) => `Đã mở rộng nhóm "${name}"`,
      groupAllCollapsed: 'Đã thu gọn tất cả các nhóm',
      groupAllExpanded: 'Đã mở rộng tất cả các nhóm',
      groupUngrouped: (name) => `Đã bỏ nhóm "${name}"`,
      layoutApplied: (dir) =>
        `Đã tự động sắp xếp sơ đồ (${dir === 'LR' ? 'Trái → Phải' : 'Trên → Dưới'})`,
      importedReplace: (count) => `Đã nhập ${count} node và thay thế sơ đồ hiện tại`,
      importedMerge: (count) => `Đã gộp thêm ${count} node vào sơ đồ`,
      syncSummary: (pushed, pulled) => `Đẩy ${pushed} · Nhận ${pulled} thay đổi`,
      signedOut: 'Đã đăng xuất khỏi Cloud.',
      signupConfirmEmail: 'Đã tạo tài khoản. Kiểm tra email để xác nhận trước khi đăng nhập.',
      syncNeedConfig: 'Vui lòng lưu Supabase URL và Anon Key hợp lệ trước.',
      syncNeedAuth: 'Vui lòng đăng nhập để đồng bộ Cloud.',
      syncFailed: 'Đồng bộ thất bại.',
      dbErrorMsg: (detail) =>
        `Không thể lưu vào IndexedDB (${detail}). Ứng dụng đang chạy tạm trên RAM — hãy Export JSON để sao lưu.`,
    },
    authModal: {
      titleSignedOut: 'Tài khoản NodeVerse',
      titleProfile: 'Hồ sơ tài khoản',
      tabLogin: 'Đăng nhập',
      tabRegister: 'Đăng ký',
      modeLocalBadge: 'Local-first (IndexedDB)',
      modeCloudBadge: 'Supabase Cloud',
      modeLocalDesc: 'Tài khoản lưu an toàn (PBKDF2-SHA256) trên thiết bị, dùng ngay không cần cấu hình server.',
      modeCloudDesc: 'Đang kết nối Supabase Auth — đồng bộ bài viết & chia sẻ đa thiết bị.',
      openSyncConfigBtn: 'Cấu hình Cloud',
      identifierLabel: 'Email hoặc @handle',
      identifierPlaceholder: 'ban@example.com hoặc @tenban',
      emailLabel: 'Email',
      emailPlaceholder: 'ban@example.com',
      displayNameLabel: 'Tên hiển thị',
      displayNamePlaceholder: 'VD: Minh Anh',
      handleLabel: 'Username (@handle)',
      handlePlaceholder: 'vd: ten_ban',
      passwordLabel: 'Mật khẩu',
      passwordPlaceholder: 'Tối thiểu 6 ký tự',
      confirmPasswordLabel: 'Nhập lại mật khẩu',
      confirmPasswordPlaceholder: 'Nhập lại mật khẩu...',
      avatarColorLabel: 'Màu đại diện',
      bioLabel: 'Giới thiệu ngắn',
      bioPlaceholder: 'Chủ đề mindmap bạn quan tâm...',
      loginBtn: 'Đăng nhập',
      registerBtn: 'Tạo tài khoản',
      saveProfileBtn: 'Lưu hồ sơ',
      profileSaved: 'Đã cập nhật hồ sơ thành công.',
      signOutBtn: 'Đăng xuất',
      postsStat: 'Bài diễn đàn',
      receivedStat: 'Được chia sẻ',
      sentStat: 'Đã gửi đi',
      confirmEmailNotice: 'Đã tạo tài khoản! Vui lòng xác nhận email trước khi đăng nhập.',
      errInvalidEmail: 'Địa chỉ email không hợp lệ.',
      errPasswordShort: 'Mật khẩu phải có ít nhất 6 ký tự.',
      errPasswordMismatch: 'Mật khẩu xác nhận không khớp.',
      errDisplayNameRequired: 'Vui lòng nhập tên hiển thị.',
      errHandleShort: 'Username (@handle) phải từ 3 ký tự chữ/số trở lên.',
      errEmailExists: 'Email này đã được đăng ký trên thiết bị.',
      errHandleExists: 'Username @handle này đã tồn tại.',
      errInvalidCredentials: 'Sai email/@handle hoặc mật khẩu.',
      errEmailNotConfirmed: 'Email chưa được xác nhận. Vui lòng kiểm tra hộp thư hoặc tắt "Confirm email" trong Supabase Auth Settings.',
      errRateLimited: 'Gửi yêu cầu quá nhanh. Vui lòng đợi vài phút rồi thử lại.',
      errNetwork: 'Không thể kết nối máy chủ xác thực. Hãy kiểm tra mạng hoặc cấu hình Supabase URL.',
      roles: {
        guest: 'Khách (Guest)',
        user: 'Thành viên (User)',
        admin: 'Quản trị viên (Admin)',
      },
      guestModeTitle: 'Phân loại tài khoản: Đang ở chế độ Khách (Guest)',
      guestModeDesc: 'Khách có thể xem, tìm kiếm và nhân bản (clone) mindmap công khai. Đăng nhập User để đăng bài, thích, bình luận; tài khoản Admin có thêm quyền kiểm duyệt và phân quyền.',
      presetAdminTitle: 'Tài khoản Admin mặc định (Local-first)',
      presetAdminDesc: 'Dùng sẵn để quản trị diễn đàn và xem mindmap mẫu do Admin biên soạn:',
      presetAdminFillBtn: 'Điền nhanh Admin',
      adminRolePanelTitle: 'Phân quyền người dùng (Guest / User / Admin)',
      adminRolePanelDesc: 'Khách chưa đăng nhập mang quyền Guest. Tại đây Admin có thể nâng/hạ quyền giữa User và Admin cho các tài khoản cục bộ.',
      promoteAdminBtn: 'Cấp Admin',
      demoteUserBtn: 'Hạ về User',
      primaryAdminLabel: 'Admin gốc',
      errUnauthorizedRole: 'Chỉ tài khoản Admin mới có quyền thay đổi vai trò.',
      errCannotDemotePrimary: 'Không thể hạ quyền tài khoản Admin mặc định của hệ thống.',
      errCannotDemoteSelf: 'Không thể tự hạ quyền của chính mình.',
    },
    forum: {
      title: 'Diễn đàn Mindmap Cộng đồng',
      subtitle: 'Khám phá, thảo luận, chia sẻ và nhân bản (clone) sơ đồ tư duy 2D/3D trực tiếp vào workspace của bạn.',
      searchPlaceholder: 'Tìm mindmap, #tag hoặc @tác_giả...',
      publishBtn: 'Đăng Mindmap hiện tại',
      loginToPublish: 'Đăng nhập để đăng bài',
      sortLatest: 'Mới nhất',
      sortPopular: 'Yêu thích nhất',
      sortMostCloned: 'Clone nhiều nhất',
      categories: {
        all: 'Tất cả',
        tech: 'Công nghệ & AI',
        business: 'Kinh doanh',
        study: 'Học tập & PKM',
        creative: 'Sáng tạo',
        personal: 'Cá nhân',
      },
      emptyState: 'Chưa có Mindmap nào khớp bộ lọc của bạn.',
      open2d: 'Mở 2D',
      open3d: 'Xem 3D',
      mergeToCanvas: 'Gộp vào sơ đồ hiện tại',
      viewDetails: 'Chi tiết & Thảo luận',
      likesCount: (count) => `${count} thích`,
      commentsCount: (count) => `${count} bình luận`,
      clonesCount: (count) => `${count} clone`,
      nodesStat: (count) => `${count} node`,
      edgesStat: (count) => `${count} liên kết`,
      groupsStat: (count) => `${count} nhóm`,
      deletePost: 'Xóa bài viết',
      commentsTitle: (count) => `Thảo luận (${count})`,
      commentPlaceholder: 'Viết nhận xét hoặc góp ý cho mindmap này...',
      sendComment: 'Gửi bình luận',
      loginToComment: 'Đăng nhập để tham gia thảo luận & thích bài viết.',
      noComments: 'Chưa có bình luận nào. Hãy là người đầu tiên góp ý!',
      publishModalTitle: 'Đăng Mindmap lên Diễn đàn',
      postTitleLabel: 'Tiêu đề Mindmap',
      postTitlePlaceholder: 'VD: Lộ trình học System Design 2026',
      postSummaryLabel: 'Mô tả tóm tắt',
      postSummaryPlaceholder: 'Giới thiệu nội dung chính và cách sử dụng sơ đồ này...',
      categoryLabel: 'Chuyên mục',
      tagsLabel: 'Thẻ (cách nhau bởi dấu phẩy)',
      tagsPlaceholder: 'ai, roadmap, architecture',
      publishSubmit: 'Đăng lên Diễn đàn',
      outlineHeading: 'Cấu trúc các nhánh chính',
      byAuthor: (name, handle) => `${name} · @${handle}`,
      adminBadge: 'Admin',
      guestBanner: 'Bạn đang duyệt với vai trò Khách (Guest): có thể xem và clone mindmap về workspace. Đăng nhập User để đăng bài & bình luận.',
      adminModerationBanner: 'Chế độ Quản trị viên (Admin): Bạn có quyền xóa mọi bài viết hoặc bình luận vi phạm trên diễn đàn.',
      deleteComment: 'Xóa bình luận',
    },
    shareModal: {
      title: 'Chia sẻ Mindmap',
      tabShare: 'Gửi & Tạo Link',
      tabReceived: 'Đã nhận',
      tabSent: 'Đã gửi',
      mindmapTitleLabel: 'Tên bản chia sẻ',
      mindmapTitlePlaceholder: 'Đặt tên dễ nhớ cho người nhận...',
      messageLabel: 'Lời nhắn (tùy chọn)',
      messagePlaceholder: 'VD: Xem giúp mình nhánh Backend và góp ý nhé!',
      permissionLabel: 'Quyền người nhận',
      permView: 'Chỉ xem & Clone',
      permEdit: 'Cho phép chỉnh sửa bản sao',
      directShareHeading: 'Gửi trực tiếp cho người dùng',
      recipientLabel: 'Email hoặc @handle người nhận',
      recipientPlaceholder: 'vd: @admin hoặc ban@example.com',
      quickPickUsers: 'Chọn nhanh tài khoản đã đăng ký:',
      sendDirectBtn: 'Gửi trực tiếp',
      linkShareHeading: 'Hoặc tạo Link chia sẻ & Mã NV',
      createLinkBtn: 'Tạo Link & Mã chia sẻ',
      copyLink: 'Chép Link (#nv-share)',
      copiedLink: 'Đã chép Link',
      copyCode: 'Chép mã',
      copiedCode: 'Đã chép',
      portableLinkNote: 'Link #nv-share chứa sẵn dữ liệu sơ đồ nên mở được ngay ở bất kỳ trình duyệt nào (kể cả khi chưa kết nối server).',
      publishToForumCta: 'Muốn chia sẻ công khai cho mọi người? Đăng lên Diễn đàn →',
      openByCodeHeading: 'Mở Mindmap từ Mã hoặc Link chia sẻ',
      codeOrLinkPlaceholder: 'Dán mã NV-XXXXXX hoặc link #nv-share=... tại đây...',
      openBtn: 'Xem trước & Mở',
      noReceived: 'Bạn chưa nhận được mindmap nào được gửi trực tiếp.',
      noSent: 'Bạn chưa chia sẻ mindmap nào.',
      revokeBtn: 'Thu hồi',
      openReplaceBtn: 'Mở trên 2D',
      openMergeBtn: 'Gộp thêm',
      loginRequiredHint: 'Đăng nhập tài khoản để gửi chia sẻ trực tiếp hoặc quản lý danh sách đã gửi.',
      signInNowBtn: 'Đăng nhập / Đăng ký ngay',
      shareSuccessMsg: (code) => `Đã tạo chia sẻ thành công! Mã: ${code}`,
      shareRevokedMsg: 'Đã thu hồi liên kết chia sẻ.',
      shareNotFoundErr: 'Không tìm thấy mã chia sẻ hoặc đường dẫn không hợp lệ.',
      toRecipient: (target) => `Gửi tới: ${target}`,
      publicLinkLabel: 'Link công khai / Mã mời',
    },
    incomingShare: {
      title: 'Bạn nhận được một Mindmap được chia sẻ',
      fromAuthor: (name, handle) => `Từ ${name} (@${handle})`,
      permissionView: 'Chế độ: Chỉ xem & nhân bản',
      permissionEdit: 'Chế độ: Cho phép chỉnh sửa',
      open2dReplace: 'Mở trên 2D View',
      open3dReplace: 'Mở trên 3D View',
      mergeCurrent: 'Gộp vào sơ đồ hiện tại',
      cancel: 'Đóng',
    },
    vault: {
      panelAria: 'Trình khám phá Vault và Outline',
      title: 'Khám phá',
      tabOutline: 'Cấu trúc',
      tabBoards: 'Sơ đồ',
      tabTags: 'Thẻ',
      filterPlaceholder: 'Lọc nhanh...',
      emptyOutline: 'Chưa có node nào trong bảng.',
      isolatedSection: 'Ghi chú rời',
      newBoard: 'Bảng mới',
      newBoardPlaceholder: 'Tên bảng tư duy...',
      universe3d: 'Vũ trụ 3D (Tất cả)',
      noTags: 'Chưa có #tag nào trong sơ đồ này.',
      clearTagFilter: 'Bỏ lọc tag',
      collapseDrawer: 'Thu gọn thanh khám phá',
    },
    studio: {
      tabInspector: 'Thuộc tính',
      tabAiStudio: 'AI Studio',
      connectorsHubBtn: '10 Kết nối AI & Bridge',
      connectionsTitle: 'Liên kết & Backlinks',
      incomingEdges: 'Nhánh đi vào',
      outgoingEdges: 'Nhánh đi ra',
      wikilinkBacklinks: 'Được nhắc tới qua [[Wikilink]]',
      wikilinkRefs: 'Tham chiếu [[Wikilink]]',
      noConnections: 'Chưa có liên kết đồ thị hay [[wikilink]] nào.',
      unlinkedBadge: 'Chưa tạo node',
    },
  },
  en: {
    app: {
      name: 'NodeVerse',
      subtitle: '2D Mindmap & 3D Graph',
      loadingDb: 'Loading data from IndexedDB...',
      loading3d: 'Loading 3D graph engine...',
      dbWarningPrefix: 'Unable to persist to IndexedDB',
      closeMemoryWarning: 'Dismiss storage warning',
    },
    topBar: {
      viewSwitchAria: 'Switch between 2D, 3D, and Forum view',
      view2d: '2D View',
      view3d: '3D View',
      viewForum: 'Forum',
      searchPlaceholder: 'Search node / tag...',
      searchMobilePlaceholder: 'Search node or #tag (Enter to jump)...',
      searchAria: 'Search nodes or tags',
      searchMobileAria: 'Search nodes on mobile',
      openMobileSearch: 'Open node search',
      clearSearch: 'Clear search',
      syncOffline: 'Offline',
      syncing: 'Syncing',
      synced: 'Synced',
      syncError: 'Sync error',
      syncLocal: 'Local-first',
      syncTooltip: 'Cloud Sync status',
      syncAriaPrefix: 'Sync status',
      syncCloudsCount: (count) => `${count} Clouds`,
      jsonButton: 'JSON',
      jsonTooltip: 'Export / Import JSON',
      jsonAria: 'Export or import JSON file',
      shareButton: 'Share',
      shareTooltip: 'Share Mindmap with others',
      shareAria: 'Open Share Mindmap dialog',
      signInButton: 'Sign in',
      accountTooltip: 'Account & Profile',
      accountAria: 'Open account or sign in',
      inspectorTooltip: 'Inspector panel',
      inspectorAria: 'Toggle inspector panel',
      helpTooltip: 'Shortcuts & Guide',
      helpAria: 'Open keyboard shortcuts and guide',
      switchToLight: 'Switch to Light theme',
      switchToDark: 'Switch to Dark theme',
      languageAria: 'Switch language Vietnamese / English',
      moreActions: 'More options',
      toggleVaultDrawer: 'Toggle Vault & Outline drawer',
      aiStudio: 'AI Studio',
      aiStudioTooltip: 'Open AI Studio panel alongside canvas',
    },
    toolbar: {
      desktopAria: 'Graph workspace tools',
      tabletAria: 'Tablet floating toolbar',
      mobileNavAria: 'Mobile quick actions navigation',
      mobileToolbarAria: 'Mobile toolbar',
      groupCreateSelect: 'Create and select nodes',
      groupLayout: 'Arrange layout',
      groupBackupSync: 'Backup and Sync',
      groupQuickActions: 'Quick actions',
      groupLayoutDetails: 'Layout & Details',
      addNode: 'Add new Node',
      addNodeShort: 'Node',
      addNodeMobileShort: '+ Node',
      addChild: 'Add child node',
      addChildTooltip: 'Add child node (Tab)',
      lasso: 'Lasso multi-select',
      lassoShort: 'Lasso',
      lassoTooltip: 'Lasso multi-select',
      lassoTabletTooltip: 'Lasso selection (Stylus/Touch)',
      groupSelected: 'Group selected nodes',
      groupSelectedTooltip: 'Group selected nodes (Ctrl+G)',
      groupShort: 'Group',
      layoutLr: 'Auto-layout horizontal',
      layoutLrTooltip: 'Auto-layout (Left → Right)',
      layoutTb: 'Auto-layout vertical',
      layoutTbTooltip: 'Auto-layout (Top → Bottom)',
      layoutShort: 'Layout',
      fitView: 'Fit to screen',
      exportImport: 'Export / Import JSON',
      cloudSync: 'Supabase Cloud Sync',
      details: 'Details',
      openDetailsAria: 'Open inspector panel',
    },
    canvas2d: {
      hint: 'Double-click empty space to add node · Tab child · Enter sibling · Hold Shift + drag to multi-select',
      lassoPrompt: 'Draw around nodes to group (Esc to cancel)',
      editNodeTitleAria: 'Edit node title',
      hasNotesTitle: 'Has Markdown notes',
      hasNotesAria: 'Has notes',
      addChildAria: (title) => `Add child node for ${title}`,
      addLabelPill: '+ Label',
      editEdgeLabelTooltip: 'Click to edit relationship label',
      disconnectTooltip: 'Disconnect edge (Delete)',
      disconnectAria: 'Disconnect edge',
      expandGroup: 'Expand group',
      expandGroupAria: (name) => `Expand group ${name}`,
      collapseGroup: 'Collapse group',
      collapseGroupAria: (name) => `Collapse group ${name}`,
      ungroup: 'Ungroup',
      ungroupAria: (name) => `Ungroup ${name}`,
      editGroupNameAria: 'Edit group name',
      collapsedCount: (count) => `${count} nodes collapsed`,
      groupBadge: 'Group',
      multiSelectAria: 'Actions for selected nodes',
      selectedCount: (count) => `${count} nodes`,
      batchGroup: 'Group',
      batchColorAria: (color) => `Apply color ${color} to selected nodes`,
      batchColorTitle: (color) => `Set color ${color}`,
      deleteSelected: 'Delete',
      clearSelection: 'Clear selection',
      rootBadge: 'Central',
      edgeOrganic: 'Organic',
      edgeStep: 'Step',
      edgeStyleTooltip: 'Switch Mindmap branch style (Organic / Step)',
      gridDots: 'Dots',
      gridLines: 'Grid',
      gridNone: 'Clean',
      gridCycleTooltip: 'Cycle canvas background (Dots → Grid → Clean)',
      focusMode: 'Focus',
      focusModeTooltip: 'Dim unrelated branches around the selected node',
      collapseAllGroups: 'Collapse groups',
      expandAllGroups: 'Expand groups',
      zoomFitTooltip: 'Fit canvas to view',
      nodeToolbarAria: 'Node quick actions',
      quickChild: 'Child',
      quickSibling: 'Sibling',
      quickFocus: 'Focus branch',
      quickRename: 'Rename (F2)',
      quickDelete: 'Delete node',
      childrenCountTooltip: (count) => `${count} child branches`,
      linksCountTooltip: (count) => `${count} connections`,
    },
    canvas3d: {
      ariaLabel: '3D Relationship Graph',
      webglLostTitle: 'WebGL Context paused due to GPU limits',
      webglLostDesc: 'You can switch back to 2D Mindmap mode to continue without interruption.',
      backTo2d: 'Back to 2D View',
      fitAll: 'Fit View',
      labels3d: '3D Labels',
      groupsCount: (count) => `Groups (${count})`,
      clearFocus: (neighbors) => `Clear focus (${neighbors} links)`,
      legendTitle: '3D Group Clusters',
      hint: 'Drag to orbit · Scroll to zoom · Click a node to highlight & fly camera',
      layoutForce: 'Force',
      layoutRadial: 'Radial',
      layoutTree: 'Tree',
      layoutSwitchAria: 'Choose 3D graph layout',
      autoOrbit: 'Orbit',
      autoOrbitTooltip: 'Auto-orbit camera around the 3D graph',
      bubbles: 'Clusters',
      bubblesTooltip: 'Toggle translucent 3D group cluster bubbles',
      legendHint: 'Click group to focus',
      clearGroupFocus: (name) => `Group focus: ${name}`,
      hoverConnections: (count) => `${count} links`,
      hoverClickHint: 'Click node to fly in & inspect',
      inspectAction: 'Inspect',
    },
    inspector: {
      panelAria: 'Inspector',
      nodeHeader: 'Node Properties',
      edgeHeader: 'Edge Properties',
      groupHeader: 'Group Properties',
      multiHeader: (count) => `${count} nodes selected`,
      overviewHeader: 'Graph Overview',
      closeSheetAria: 'Close bottom sheet',
      closeDrawerAria: 'Close inspector drawer',
      multiSelectDesc: (count) => `You currently have ${count} nodes selected.`,
      groupIntoOne: 'Group into 1 cluster',
      statsNodes: 'Nodes',
      statsEdges: 'Links',
      statsGroups: 'Groups',
      quickTipsTitle: 'Quick tips',
      quickTips: [
        'Double-click empty canvas to create a node',
        'Double-click any node to edit inline',
        'Drag from a handle dot to connect nodes',
        'Click an edge to label or change arrows',
        'Switch to 3D View anytime',
      ],
      existingGroups: 'Existing groups',
      groupCollapsed: 'Collapsed',
      groupOpen: 'Open',
    },
    nodeInspector: {
      titleLabel: 'Node Title',
      colorLabel: 'Accent Color',
      customColor: 'Custom',
      customColorAria: 'Pick custom color',
      selectColorAria: (color) => `Select color ${color}`,
      groupLabel: 'Group',
      noGroup: 'No group assigned',
      tagsLabel: 'Tags',
      tagPlaceholder: 'Add tag (Enter)...',
      addTagAria: 'Add tag',
      removeTagAria: (tag) => `Remove tag ${tag}`,
      notesLabel: 'Notes (Markdown)',
      tabEdit: 'Edit',
      tabPreview: 'Preview',
      notesPlaceholder: 'Supports # Headings, **bold**, *italic*, `code`, - lists...',
      emptyMarkdown: 'No notes yet. Switch to Edit to write basic Markdown.',
      addChild: 'Add Child',
      addSibling: 'Add Sibling',
      flyToNode: 'Fly camera to this node',
      deleteNode: 'Delete Node',
    },
    edgeInspector: {
      connectionLabel: 'Connection source → target',
      labelField: 'Relationship Label',
      labelPlaceholder: 'e.g. influences, belongs to...',
      quickLabels: ['influences', 'belongs to', 'depends on', 'supports', 'extends'],
      styleLabel: 'Line Style',
      styleHierarchy: 'Solid (Mindmap)',
      styleRelation: 'Dashed (Cross-link)',
      directionLabel: 'Arrow Direction',
      dirNone: 'None',
      dirForward: '1-way',
      dirBoth: '2-way',
      colorLabel: 'Edge Color',
      selectColorAria: (color) => `Select edge color ${color}`,
      disconnectBtn: 'Disconnect (Delete)',
    },
    groupInspector: {
      nameLabel: 'Group Name',
      colorLabel: 'Group Color',
      selectColorAria: (color) => `Select group color ${color}`,
      expandBtn: (count) => `Expand group (${count} nodes)`,
      collapseBtn: 'Collapse into single card',
      membersLabel: (count) => `Members (${count})`,
      noMembers: 'This group has no nodes yet.',
      ungroupBtn: 'Ungroup (keep nodes)',
      deleteGroupBtn: 'Delete group & members',
    },
    modal: {
      closeAria: 'Close dialog',
    },
    exportModal: {
      title: 'Export / Import JSON',
      exportHeading: 'Backup (Export JSON)',
      exportDesc: (nodes, edges, groups) =>
        `Export all ${nodes} nodes, ${edges} edges, and ${groups} groups.`,
      downloadBtn: 'Download .JSON',
      copyBtn: 'Copy JSON',
      copiedBtn: 'Copied',
      clipboardError: 'Clipboard access denied. Please use Download .JSON instead.',
      importHeading: 'Restore / Import JSON',
      chooseFile: 'Choose .json file',
      pastePlaceholder: 'Paste JSON content here or select a .json file...',
      replaceMode: 'Replace graph',
      mergeMode: 'Merge into graph',
      importBtn: 'Import Data',
      fileTooLarge: 'JSON file exceeds the 5 MB limit.',
    },
    syncModal: {
      title: 'Cloud Sync (Supabase Realtime)',
      statusOffline: 'Offline (Local-first IndexedDB)',
      statusConnected: (email) => `Connected: ${email}`,
      statusLocal: 'Local-first mode (Not signed in)',
      lastSync: (time) => `Last synced: ${time}`,
      localFirstDesc: 'Every edit writes instantly to IndexedDB with zero latency.',
      syncBtn: 'Sync Now',
      configHeading: '1. Supabase Project Config',
      copySql: 'Copy Schema SQL',
      copiedSql: 'SQL Copied',
      sqlCopyError: 'Unable to copy to clipboard.',
      urlLabel: 'Supabase URL',
      keyLabel: 'Supabase Anon Key',
      schemaHintPrefix: 'Run',
      schemaHintSuffix: 'inside your Supabase SQL Editor.',
      saveConfigBtn: 'Save Config',
      configSaved: 'Saved Supabase configuration locally.',
      invalidUrl: 'Supabase URL must use https:// (or http://localhost for local dev).',
      saveConfigError: 'Failed to save configuration.',
      activeAccount: 'Active sync account',
      lwwNote: 'Last-Write-Wins (updatedAt)',
      signOutBtn: 'Sign Out',
      accountHeading: '2. Sync Account',
      loginTab: 'Sign In',
      signupTab: 'Sign Up',
      emailPlaceholder: 'Email',
      passwordPlaceholder: 'Password (>= 6 chars)',
      loginSubmit: 'Sign In & Sync Now',
      signupSubmit: 'Create Account',
      authError: 'Authentication error.',
      cloudTitle: 'Cloud Sync Center',
      connectedClouds: (count) =>
        count > 0 ? `${count} Cloud provider(s) connected` : 'No Cloud provider connected',
      syncAllBtn: 'Sync All',
      providerNames: {
        google_drive: 'Google Drive',
        onedrive: 'OneDrive',
        wps_drive: 'WPS Drive',
        dropbox: 'Dropbox',
        supabase: 'Supabase',
      },
      driveConnected: 'Connected',
      driveAccountFallback: 'Cloud Drive Account',
      driveSyncFileLabel: 'Sync file',
      driveAutoSync: 'Auto-sync on changes',
      driveDisconnect: 'Disconnect',
      driveOAuthHeading: 'Connect via OAuth 2.0 (PKCE)',
      driveClientIdLabel: 'Client ID / App ID',
      driveClientIdPlaceholder: 'Paste your OAuth App Client ID...',
      driveRedirectUriLabel: 'Redirect URI (add to your OAuth App console)',
      driveCopyRedirect: 'Copy URI',
      driveCopiedRedirect: 'Copied',
      driveConnectOAuthBtn: (name) => `Connect ${name}`,
      driveOrTokenHeading: 'Or connect directly with Access Token',
      driveTokenPlaceholder: 'Paste Bearer Access Token...',
      driveConnectTokenBtn: 'Connect with Token',
      wpsModeLabel: 'WPS Drive Mode',
      wpsModeOpenApi: 'WPS OpenAPI',
      wpsModeWebDav: 'WebDAV / Bridge',
      wpsEndpointLabel: 'WPS Endpoint URL (optional)',
      wpsEndpointPlaceholder: 'https://openapi.wps.cn or HTTPS WebDAV URL',
      driveHintGoogle: 'Stores nodeverse-sync.json safely in your Google Drive using drive.file scope.',
      driveHintOneDrive: 'Stores privately inside Microsoft OneDrive AppFolder (special/approot).',
      driveHintDropbox: 'Stores /nodeverse-sync.json inside your Dropbox App Folder via PKCE.',
      driveHintWps: 'Supports WPS OpenAPI v7 or an HTTPS WebDAV bridge for nodeverse-sync.json.',
      testConnectionBtn: 'Test Connection & Schema',
      testingConnection: 'Checking...',
      fullResyncBtn: 'Full Resync',
      diagHeading: 'Database Diagnostics',
      diagReachable: 'Supabase Server Reachable',
      diagUnreachable: 'Cannot Reach Supabase Server',
      diagSchemaReady: 'Schema v2 Ready (8 tables + linked_board_id + RPC)',
      diagSchemaOutdated: 'Outdated schema (v1) — re-run supabase/schema.sql to upgrade',
      diagSchemaMissing: 'Database tables not initialized yet',
      diagLatency: (ms) => `Latency: ${ms}ms`,
      diagAuthSignedIn: (email) => `Auth session: ${email}`,
      diagAuthGuest: 'Auth session: Not signed in (sign in below in Step 2)',
      diagMissingTables: (tables) => `Missing tables: ${tables.join(', ')}`,
      diagEnvHint: 'Production tip: preconfigure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel/.env so every user connects automatically.',
      setupGuideToggle: 'Supabase Database Setup Guide (4 Steps)',
      setupSteps: [
        '1. Create a free project at supabase.com/dashboard, then open Project Settings → Data API & API Keys to copy your Project URL and anon public key.',
        '2. Click "Copy Schema SQL" above → open SQL Editor in Supabase Dashboard → paste the full script and click Run.',
        '3. In Supabase Authentication → URL Configuration, add your app URL (e.g. http://localhost:5173 or your Vercel domain) to Site URL / Redirect URLs.',
        '4. Paste the URL & Anon Key above → Save Config → click "Test Connection & Schema" → sign up / sign in below to start Realtime sync.',
      ],
      openSupabaseDashboard: 'Open Supabase Dashboard',
    },
    shortcutsModal: {
      title: 'Shortcuts & Quick Guide',
      items: [
        { key: 'Ctrl / Cmd + K', desc: 'Open Command Palette (jump to nodes, boards, actions)' },
        { key: 'Ctrl / Cmd + Z / Shift+Z', desc: 'Undo / Redo graph changes' },
        { key: 'Ctrl / Cmd + C / V / D', desc: 'Copy / Paste / Duplicate selected nodes' },
        { key: 'Double-click / Double-tap', desc: 'Quickly create a new node at cursor position' },
        { key: 'Double-click Node', desc: 'Edit node title inline immediately' },
        { key: 'Tab', desc: 'Create a child node connected as a Mindmap branch' },
        { key: 'Enter', desc: 'Create a sibling node next to the selected node' },
        { key: 'Delete / Backspace', desc: 'Delete selected nodes or disconnect selected edge' },
        { key: 'Shift + Drag', desc: 'Select multiple nodes at once for grouping' },
        { key: 'Ctrl / Cmd + G', desc: 'Group selected nodes into a container' },
        { key: 'F2', desc: 'Rename selected node' },
        { key: '← / → / Space', desc: 'Navigate slides during Presentation Mode' },
        { key: 'Esc', desc: 'Exit Lasso / Presentation / Cancel rename / Clear selection' },
      ],
      footer:
        'All changes save immediately to IndexedDB (works offline) and sync automatically via Supabase Realtime when signed in.',
    },
    errorBoundary: {
      fallbackTitle: 'Canvas rendering error',
      title2d: '2D Canvas encountered an error',
      title3d: 'Unable to initialize 3D WebGL Graph',
      unexpectedError: 'An unexpected rendering error occurred.',
      retry: 'Reload Canvas',
      backTo2d: 'Back to 2D View',
    },
    store: {
      defaultNodeTitle: 'New Idea',
      defaultChildTitle: 'New Branch',
      defaultSiblingTitle: 'Sibling Idea',
      defaultGroupName: (index) => `Group ${index}`,
      switched3d: 'Switched to 3D Graph View',
      switched2d: 'Switched to 2D Mindmap View',
      switchedForum: 'Opened Community Mindmap Forum',
      postPublished: (title) => `Published "${title}" to the Mindmap Forum`,
      postCloned: (title) => `Cloned Mindmap "${title}" into your workspace`,
      shareImported: (title) => `Opened shared Mindmap "${title}"`,
      lassoOn: 'Lasso selection enabled',
      lassoOff: 'Lasso selection disabled',
      lassoHit: (count) => `Selected ${count} nodes`,
      lassoMiss: 'No nodes inside selection area',
      nodeCreated: (title) => `Created node "${title}"`,
      childAdded: (parentTitle) => `Added child node to "${parentTitle}"`,
      nodesDeleted: (count) => `Deleted ${count} node(s)`,
      edgeCreated: 'Created new connection',
      edgeDeleted: 'Connection removed',
      groupCreated: (count, name) => `Grouped ${count} nodes into "${name}"`,
      groupCollapsed: (name) => `Collapsed group "${name}"`,
      groupExpanded: (name) => `Expanded group "${name}"`,
      groupAllCollapsed: 'Collapsed all groups',
      groupAllExpanded: 'Expanded all groups',
      groupUngrouped: (name) => `Ungrouped "${name}"`,
      layoutApplied: (dir) =>
        `Applied auto-layout (${dir === 'LR' ? 'Left → Right' : 'Top → Bottom'})`,
      importedReplace: (count) => `Imported ${count} nodes and replaced graph`,
      importedMerge: (count) => `Merged ${count} nodes into graph`,
      syncSummary: (pushed, pulled) => `Pushed ${pushed} · Pulled ${pulled} changes`,
      signedOut: 'Signed out of Cloud.',
      signupConfirmEmail: 'Account created. Check your email to confirm before signing in.',
      syncNeedConfig: 'Please save a valid Supabase URL and Anon Key first.',
      syncNeedAuth: 'Please sign in to sync with Cloud.',
      syncFailed: 'Sync failed.',
      dbErrorMsg: (detail) =>
        `IndexedDB write failed (${detail}). Running in temporary memory — export JSON to back up.`,
    },
    authModal: {
      titleSignedOut: 'NodeVerse Account',
      titleProfile: 'Account Profile',
      tabLogin: 'Sign In',
      tabRegister: 'Sign Up',
      modeLocalBadge: 'Local-first (IndexedDB)',
      modeCloudBadge: 'Supabase Cloud',
      modeLocalDesc: 'Stored securely on this device with PBKDF2-SHA256 — works instantly without external setup.',
      modeCloudDesc: 'Connected to Supabase Auth — syncs your posts & shares across devices.',
      openSyncConfigBtn: 'Cloud Settings',
      identifierLabel: 'Email or @handle',
      identifierPlaceholder: 'you@example.com or @yourhandle',
      emailLabel: 'Email',
      emailPlaceholder: 'you@example.com',
      displayNameLabel: 'Display Name',
      displayNamePlaceholder: 'e.g. Alex Nguyen',
      handleLabel: 'Username (@handle)',
      handlePlaceholder: 'e.g. alex_mind',
      passwordLabel: 'Password',
      passwordPlaceholder: 'At least 6 characters',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Re-enter password...',
      avatarColorLabel: 'Avatar Color',
      bioLabel: 'Short Bio',
      bioPlaceholder: 'Mindmap topics you care about...',
      loginBtn: 'Sign In',
      registerBtn: 'Create Account',
      saveProfileBtn: 'Save Profile',
      profileSaved: 'Profile updated successfully.',
      signOutBtn: 'Sign Out',
      postsStat: 'Forum posts',
      receivedStat: 'Received',
      sentStat: 'Sent',
      confirmEmailNotice: 'Account created! Please check your email to confirm before signing in.',
      errInvalidEmail: 'Please enter a valid email address.',
      errPasswordShort: 'Password must be at least 6 characters.',
      errPasswordMismatch: 'Password confirmation does not match.',
      errDisplayNameRequired: 'Please enter a display name.',
      errHandleShort: 'Username (@handle) must have at least 3 alphanumeric characters.',
      errEmailExists: 'An account with this email already exists on this device.',
      errHandleExists: 'This @handle is already taken.',
      errInvalidCredentials: 'Invalid email/@handle or password.',
      errEmailNotConfirmed: 'Email is not confirmed yet. Check your inbox or disable "Confirm email" in Supabase Auth Settings.',
      errRateLimited: 'Too many requests. Please wait a few minutes and try again.',
      errNetwork: 'Unable to reach authentication server. Check your network or Supabase URL config.',
      roles: {
        guest: 'Guest',
        user: 'User',
        admin: 'Admin',
      },
      guestModeTitle: 'Account Role: Browsing as Guest',
      guestModeDesc: 'Guests can browse and clone public mindmaps. Sign in as User to publish, like, and comment; Admin accounts can moderate forum posts and manage roles.',
      presetAdminTitle: 'Prepared Default Admin Account (Local-first)',
      presetAdminDesc: 'Ready to sign in for forum moderation and official Admin mindmaps:',
      presetAdminFillBtn: 'Fill Admin',
      adminRolePanelTitle: 'User Role Management (Guest / User / Admin)',
      adminRolePanelDesc: 'Unauthenticated visitors have Guest access. Admins can promote or demote local accounts between User and Admin.',
      promoteAdminBtn: 'Make Admin',
      demoteUserBtn: 'Set User',
      primaryAdminLabel: 'Primary Admin',
      errUnauthorizedRole: 'Only Admin accounts can change user roles.',
      errCannotDemotePrimary: 'The primary system Admin account cannot be demoted.',
      errCannotDemoteSelf: 'You cannot demote your own Admin role.',
    },
    forum: {
      title: 'Community Mindmap Forum',
      subtitle: 'Discover, discuss, share, and clone 2D/3D mindmaps straight into your NodeVerse workspace.',
      searchPlaceholder: 'Search mindmaps, #tags, or @author...',
      publishBtn: 'Publish Current Mindmap',
      loginToPublish: 'Sign in to publish',
      sortLatest: 'Latest',
      sortPopular: 'Most Liked',
      sortMostCloned: 'Most Cloned',
      categories: {
        all: 'All',
        tech: 'Tech & AI',
        business: 'Business',
        study: 'Study & PKM',
        creative: 'Creative',
        personal: 'Personal',
      },
      emptyState: 'No mindmaps match your current filter.',
      open2d: 'Open 2D',
      open3d: 'View 3D',
      mergeToCanvas: 'Merge into Workspace',
      viewDetails: 'Details & Discussion',
      likesCount: (count) => `${count} likes`,
      commentsCount: (count) => `${count} comments`,
      clonesCount: (count) => `${count} clones`,
      nodesStat: (count) => `${count} nodes`,
      edgesStat: (count) => `${count} edges`,
      groupsStat: (count) => `${count} groups`,
      deletePost: 'Delete post',
      commentsTitle: (count) => `Discussion (${count})`,
      commentPlaceholder: 'Write a comment or feedback on this mindmap...',
      sendComment: 'Post Comment',
      loginToComment: 'Sign in to like posts and join the discussion.',
      noComments: 'No comments yet. Be the first to share feedback!',
      publishModalTitle: 'Publish Mindmap to Forum',
      postTitleLabel: 'Mindmap Title',
      postTitlePlaceholder: 'e.g. System Design Roadmap 2026',
      postSummaryLabel: 'Summary',
      postSummaryPlaceholder: 'Describe what this mindmap covers and how to use it...',
      categoryLabel: 'Category',
      tagsLabel: 'Tags (comma separated)',
      tagsPlaceholder: 'ai, roadmap, architecture',
      publishSubmit: 'Publish Now',
      outlineHeading: 'Key Branches & Nodes',
      byAuthor: (name, handle) => `${name} · @${handle}`,
      adminBadge: 'Admin',
      guestBanner: 'Browsing as Guest: you can explore and clone mindmaps. Sign in as a User to publish, like, and comment.',
      adminModerationBanner: 'Admin Moderation Mode: you can delete any forum post or comment.',
      deleteComment: 'Delete comment',
    },
    shareModal: {
      title: 'Share Mindmap',
      tabShare: 'Share & Link',
      tabReceived: 'Received',
      tabSent: 'Sent',
      mindmapTitleLabel: 'Share Title',
      mindmapTitlePlaceholder: 'Give this shared mindmap a clear title...',
      messageLabel: 'Note to recipient (optional)',
      messagePlaceholder: 'e.g. Take a look at the Backend branch and let me know!',
      permissionLabel: 'Recipient Permission',
      permView: 'View & Clone',
      permEdit: 'Allow editing copy',
      directShareHeading: 'Send directly to a user',
      recipientLabel: 'Recipient email or @handle',
      recipientPlaceholder: 'e.g. @admin or friend@example.com',
      quickPickUsers: 'Quick-pick registered users:',
      sendDirectBtn: 'Send Directly',
      linkShareHeading: 'Or generate Share Link & Code',
      createLinkBtn: 'Create Share Link & Code',
      copyLink: 'Copy Link (#nv-share)',
      copiedLink: 'Link Copied',
      copyCode: 'Copy Code',
      copiedCode: 'Copied',
      portableLinkNote: 'Portable #nv-share links embed the entire graph so any browser can open them immediately even without a backend server.',
      publishToForumCta: 'Want to share publicly with everyone? Publish to Forum →',
      openByCodeHeading: 'Open Mindmap by Code or Share Link',
      codeOrLinkPlaceholder: 'Paste NV-XXXXXX code or #nv-share=... link here...',
      openBtn: 'Preview & Open',
      noReceived: 'You have not received any direct mindmap shares yet.',
      noSent: 'You have not shared any mindmaps yet.',
      revokeBtn: 'Revoke',
      openReplaceBtn: 'Open 2D',
      openMergeBtn: 'Merge',
      loginRequiredHint: 'Sign in to send direct shares or manage your shared links.',
      signInNowBtn: 'Sign In / Register',
      shareSuccessMsg: (code) => `Share created! Code: ${code}`,
      shareRevokedMsg: 'Share revoked.',
      shareNotFoundErr: 'Share code not found or invalid share link.',
      toRecipient: (target) => `To: ${target}`,
      publicLinkLabel: 'Invite Code / Link',
    },
    incomingShare: {
      title: 'Shared Mindmap Invitation',
      fromAuthor: (name, handle) => `From ${name} (@${handle})`,
      permissionView: 'Permission: View & Clone',
      permissionEdit: 'Permission: Edit Copy',
      open2dReplace: 'Open in 2D View',
      open3dReplace: 'Open in 3D View',
      mergeCurrent: 'Merge into Current Graph',
      cancel: 'Close',
    },
    vault: {
      panelAria: 'Vault and Outline explorer',
      title: 'Explorer',
      tabOutline: 'Outline',
      tabBoards: 'Boards',
      tabTags: 'Tags',
      filterPlaceholder: 'Quick filter...',
      emptyOutline: 'No nodes in this board yet.',
      isolatedSection: 'Standalone notes',
      newBoard: 'New board',
      newBoardPlaceholder: 'Mindmap title...',
      universe3d: 'Universe 3D (All boards)',
      noTags: 'No #tags in this board yet.',
      clearTagFilter: 'Clear tag filter',
      collapseDrawer: 'Collapse explorer drawer',
    },
    studio: {
      tabInspector: 'Properties',
      tabAiStudio: 'AI Studio',
      connectorsHubBtn: '10 AI Connectors & Bridges',
      connectionsTitle: 'Connections & Backlinks',
      incomingEdges: 'Incoming links',
      outgoingEdges: 'Outgoing links',
      wikilinkBacklinks: 'Referenced via [[Wikilink]]',
      wikilinkRefs: '[[Wikilink]] mentions',
      noConnections: 'No graph edges or [[wikilinks]] yet.',
      unlinkedBadge: 'Not created',
    },
  },
};

export function getTranslations(locale: Locale): TranslationSchema {
  return TRANSLATIONS[locale];
}

export function useI18n(): TranslationSchema {
  const locale = useSettingsStore((s) => s.locale);
  return TRANSLATIONS[locale];
}
