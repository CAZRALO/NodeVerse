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
    groups: Array<{
      title: string;
      items: Array<{ key: string; desc: string }>;
    }>;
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
      loadingDb: 'Đang tải không gian làm việc...',
      loading3d: 'Đang tải engine đồ thị 3D...',
      dbWarningPrefix: 'Không thể lưu dữ liệu tự động',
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
      syncLocal: 'Đồng bộ',
      syncTooltip: 'Trạng thái đồng bộ Cloud',
      syncAriaPrefix: 'Trạng thái đồng bộ',
      syncCloudsCount: (count) => `${count} Cloud`,
      jsonButton: 'Xuất / Nhập',
      jsonTooltip: 'Xuất / Nhập đa định dạng',
      jsonAria: 'Mở hộp thoại Xuất hoặc Nhập đa định dạng',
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
      cloudSync: 'Đồng bộ đám mây',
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
      title: 'Xuất & Nhập đa định dạng',
      exportHeading: 'Xuất bản & Sao lưu',
      exportDesc: (nodes, edges, groups) =>
        `Xuất toàn bộ ${nodes} node, ${edges} liên kết và ${groups} nhóm.`,
      downloadBtn: 'Tải xuống',
      copyBtn: 'Sao chép',
      copiedBtn: 'Đã sao chép',
      clipboardError: 'Không thể truy cập clipboard. Hãy dùng nút tải tệp xuống.',
      importHeading: 'Khôi phục / Nhập sơ đồ',
      chooseFile: 'Chọn tệp',
      pastePlaceholder: 'Dán JSON, Markdown, OPML, FreeMind (.mm) hoặc Mermaid vào đây...',
      replaceMode: 'Thay thế sơ đồ',
      mergeMode: 'Gộp thêm',
      importBtn: 'Nhập dữ liệu',
      fileTooLarge: 'Tệp nhập vượt quá giới hạn 5 MB.',
    },
    syncModal: {
      title: 'Đồng bộ Cloud (Supabase Realtime)',
      statusOffline: 'Đang ngoại tuyến',
      statusConnected: (email) => `Đã kết nối: ${email}`,
      statusLocal: 'Chưa kết nối đồng bộ đám mây',
      lastSync: (time) => `Đồng bộ gần nhất: ${time}`,
      localFirstDesc: 'Dữ liệu của bạn luôn được tự động lưu an toàn.',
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
      configSaved: 'Đã lưu cấu hình đồng bộ.',
      invalidUrl: 'URL kết nối phải bắt đầu bằng https://.',
      saveConfigError: 'Không thể lưu cấu hình.',
      activeAccount: 'Tài khoản đang đồng bộ',
      lwwNote: 'Tự động đồng bộ mới nhất',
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
      diagSchemaReady: 'Cơ sở dữ liệu đã sẵn sàng',
      diagSchemaOutdated: 'Cần cập nhật cấu trúc cơ sở dữ liệu (chạy lại Schema SQL)',
      diagSchemaMissing: 'Chưa khởi tạo bảng trong SQL Editor',
      diagLatency: (ms) => `Độ trễ: ${ms}ms`,
      diagAuthSignedIn: (email) => `Phiên Auth: ${email}`,
      diagAuthGuest: 'Chưa đăng nhập tài khoản đồng bộ (đăng nhập ở mục 2 bên dưới)',
      diagMissingTables: (tables) => `Thiếu bảng: ${tables.join(', ')}`,
      diagEnvHint: 'Quản trị viên có thể cấu hình sẵn kết nối qua biến môi trường triển khai để tự động áp dụng cho toàn bộ người dùng.',
      setupGuideToggle: 'Hướng dẫn liên kết Database Supabase (4 bước)',
      setupSteps: [
        '1. Tạo project miễn phí tại supabase.com/dashboard, vào Project Settings → Data API & API Keys để lấy Project URL và anon public key.',
        '2. Nhấn "Chép Schema SQL" ở trên → mở SQL Editor trong Supabase Dashboard → dán toàn bộ script và nhấn Run.',
        '3. Vào Authentication → URL Configuration trên Supabase, thêm địa chỉ trang web của bạn vào Site URL / Redirect URLs.',
        '4. Dán URL & Anon Key vào form trên → Lưu cấu hình → nhấn "Kiểm tra kết nối & Schema" → đăng ký/đăng nhập ở mục 2 để bật đồng bộ Realtime.',
      ],
      openSupabaseDashboard: 'Mở Supabase Dashboard',
    },
    shortcutsModal: {
      title: 'Phím tắt & Hướng dẫn nhanh',
      groups: [
        {
          title: 'Điều hướng & Giao diện',
          items: [
            { key: 'Ctrl / Cmd + K', desc: 'Mở Bảng lệnh nhanh (tìm node, chuyển bảng, Universe 3D, chạy lệnh)' },
            { key: '?', desc: 'Mở nhanh bảng Phím tắt & Hướng dẫn này' },
            { key: 'Double-click Node (3D)', desc: 'Bay mượt tới node trong không gian 3D & mở Focus Card' },
          ],
        },
        {
          title: 'Soạn thảo Mindmap (2D)',
          items: [
            { key: 'Double-click / Double-tap (2D)', desc: 'Tạo nhanh node mới tại vị trí trỏ chuột trên canvas 2D' },
            { key: 'Chuột phải (2D)', desc: 'Mở menu ngữ cảnh (tạo node, bố cục Ngang / Dọc / Cân bằng, nhóm)' },
            { key: 'Double-click Node (2D)', desc: 'Chỉnh sửa tiêu đề node trực tiếp (ô nhập tự giãn dòng)' },
            { key: '↑ / ↓ / ← / → (2D)', desc: 'Duyệt nhanh giữa node cha, node con và các nhánh ngang cấp' },
            { key: 'Tab (2D & đang sửa tên)', desc: 'Lưu tên đang gõ và tạo liền node con mới nối dây tự động' },
            { key: 'Enter (2D)', desc: 'Tạo node ngang cấp (hoặc tạo nhánh con nếu đang chọn Root)' },
            { key: 'Space (2D)', desc: 'Thu gọn / mở rộng nhanh toàn bộ nhánh con của node đang chọn' },
            { key: 'Kéo thả vào Node khác', desc: 'Kéo 1 node thả đè lên node khác để đổi nhánh cha (Re-parent)' },
            { key: 'F / Ctrl+0 / + / -', desc: 'Căn vừa toàn bộ sơ đồ (Fit View) hoặc phóng to / thu nhỏ' },
            { key: 'F2 (2D)', desc: 'Sửa tên node đang chọn' },
          ],
        },
        {
          title: 'Chọn, Clipboard & Lịch sử (2D & 3D)',
          items: [
            { key: 'Ctrl / Cmd + A (2D)', desc: 'Chọn toàn bộ node đang hiển thị trên bảng' },
            { key: 'Ctrl / Cmd + Z', desc: 'Hoàn tác (Undo) thay đổi sơ đồ' },
            { key: 'Ctrl / Cmd + Y / Shift+Z', desc: 'Làm lại (Redo) thay đổi vừa hoàn tác' },
            { key: 'Ctrl / Cmd + C / V / D (2D)', desc: 'Sao chép / Dán / Nhân bản các node đang chọn' },
            { key: 'Shift + Kéo chuột (2D)', desc: 'Chọn nhiều node cùng lúc để chỉnh hoặc gom nhóm' },
            { key: 'Ctrl / Cmd + G (2D)', desc: 'Gom các node đang chọn thành một Nhóm (Group)' },
            { key: 'Delete / Backspace', desc: 'Xóa các node đang chọn (2D & 3D) hoặc cắt dây liên kết' },
            { key: 'Esc', desc: 'Thoát Lasso / Trình chiếu / Hủy sửa tên / Bỏ chọn' },
          ],
        },
        {
          title: 'Chế độ Trình chiếu',
          items: [
            { key: '← / → / Space', desc: 'Chuyển slide trước / kế tiếp khi đang trình chiếu' },
          ],
        },
      ],
      footer:
        'Mọi thay đổi được tự động lưu an toàn và có thể đồng bộ đa thiết bị qua Google Drive, OneDrive, Dropbox, WPS Drive hoặc đám mây.',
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
        `Không thể lưu dữ liệu trên trình duyệt (${detail}). Thay đổi đang được giữ tạm thời — hãy xuất tệp JSON để sao lưu.`,
    },
    authModal: {
      titleSignedOut: 'Tài khoản NodeVerse',
      titleProfile: 'Hồ sơ tài khoản',
      tabLogin: 'Đăng nhập',
      tabRegister: 'Đăng ký',
      identifierLabel: '',
      identifierPlaceholder: '',
      emailLabel: 'Email',
      emailPlaceholder: '',
      displayNameLabel: 'Tên hiển thị',
      displayNamePlaceholder: '',
      handleLabel: 'Username (@handle)',
      handlePlaceholder: '',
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
      errEmailExists: 'Email này đã được đăng ký.',
      errHandleExists: 'Username @handle này đã tồn tại.',
      errInvalidCredentials: 'Sai email/@handle hoặc mật khẩu.',
      errEmailNotConfirmed: 'Email chưa được xác nhận. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản.',
      errRateLimited: 'Gửi yêu cầu quá nhanh. Vui lòng đợi vài phút rồi thử lại.',
      errNetwork: 'Không thể kết nối máy chủ xác thực. Vui lòng kiểm tra kết nối mạng và thử lại.',
      roles: {
        guest: 'Khách',
        user: 'Thành viên',
        admin: 'Quản trị viên',
      },
      adminRolePanelTitle: 'Quản lý phân quyền',
      adminRolePanelDesc: 'Cấp hoặc thu hồi quyền quản trị cho các thành viên.',
      promoteAdminBtn: 'Cấp Admin',
      demoteUserBtn: 'Hạ về User',
      primaryAdminLabel: 'Quản trị chính',
      errUnauthorizedRole: 'Chỉ tài khoản Admin mới có quyền thay đổi vai trò.',
      errCannotDemotePrimary: 'Không thể hạ quyền tài khoản quản trị viên chính.',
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
      recipientPlaceholder: 'vd: @tenban hoặc ban@example.com',
      quickPickUsers: 'Chọn nhanh tài khoản đã đăng ký:',
      sendDirectBtn: 'Gửi trực tiếp',
      linkShareHeading: 'Hoặc tạo liên kết & mã chia sẻ',
      createLinkBtn: 'Tạo Link & Mã chia sẻ',
      copyLink: 'Chép liên kết',
      copiedLink: 'Đã chép Link',
      copyCode: 'Chép mã',
      copiedCode: 'Đã chép',
      portableLinkNote: 'Liên kết chia sẻ chứa sẵn dữ liệu sơ đồ, giúp người nhận mở xem ngay trên mọi trình duyệt.',
      publishToForumCta: 'Muốn chia sẻ công khai cho mọi người? Đăng lên Diễn đàn →',
      openByCodeHeading: 'Mở Mindmap từ Mã hoặc Link chia sẻ',
      codeOrLinkPlaceholder: 'Dán mã chia sẻ (NV-XXXXXX) hoặc liên kết tại đây...',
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
      loadingDb: 'Loading workspace...',
      loading3d: 'Loading 3D graph engine...',
      dbWarningPrefix: 'Unable to save data automatically',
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
      syncLocal: 'Sync',
      syncTooltip: 'Cloud Sync status',
      syncAriaPrefix: 'Sync status',
      syncCloudsCount: (count) => `${count} Clouds`,
      jsonButton: 'Export / Import',
      jsonTooltip: 'Multi-format Export / Import',
      jsonAria: 'Open multi-format Export or Import dialog',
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
      cloudSync: 'Cloud Sync',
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
      title: 'Multi-Format Export & Import',
      exportHeading: 'Export & Backup',
      exportDesc: (nodes, edges, groups) =>
        `Export all ${nodes} nodes, ${edges} edges, and ${groups} groups.`,
      downloadBtn: 'Download',
      copyBtn: 'Copy',
      copiedBtn: 'Copied',
      clipboardError: 'Clipboard access denied. Please use a file download button instead.',
      importHeading: 'Restore / Import Graph',
      chooseFile: 'Choose file',
      pastePlaceholder: 'Paste JSON, Markdown, OPML, FreeMind (.mm), or Mermaid here...',
      replaceMode: 'Replace graph',
      mergeMode: 'Merge into graph',
      importBtn: 'Import Data',
      fileTooLarge: 'Import file exceeds the 5 MB limit.',
    },
    syncModal: {
      title: 'Cloud Sync (Supabase Realtime)',
      statusOffline: 'Offline',
      statusConnected: (email) => `Connected: ${email}`,
      statusLocal: 'Cloud sync not connected',
      lastSync: (time) => `Last synced: ${time}`,
      localFirstDesc: 'Your workspaces are automatically saved.',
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
      configSaved: 'Sync configuration saved.',
      invalidUrl: 'Connection URL must start with https://.',
      saveConfigError: 'Failed to save configuration.',
      activeAccount: 'Active sync account',
      lwwNote: 'Auto-sync latest changes',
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
      diagSchemaReady: 'Database schema is ready',
      diagSchemaOutdated: 'Database schema needs update (re-run Schema SQL)',
      diagSchemaMissing: 'Database tables not initialized yet',
      diagLatency: (ms) => `Latency: ${ms}ms`,
      diagAuthSignedIn: (email) => `Auth session: ${email}`,
      diagAuthGuest: 'Not signed in to sync account (sign in below in Step 2)',
      diagMissingTables: (tables) => `Missing tables: ${tables.join(', ')}`,
      diagEnvHint: 'Administrators can preconfigure connection settings via deployment environment variables for all users.',
      setupGuideToggle: 'Supabase Database Setup Guide (4 Steps)',
      setupSteps: [
        '1. Create a free project at supabase.com/dashboard, then open Project Settings → Data API & API Keys to copy your Project URL and anon public key.',
        '2. Click "Copy Schema SQL" above → open SQL Editor in Supabase Dashboard → paste the full script and click Run.',
        '3. In Supabase Authentication → URL Configuration, add your web app URL to Site URL / Redirect URLs.',
        '4. Paste the URL & Anon Key above → Save Config → click "Test Connection & Schema" → sign up / sign in below to start Realtime sync.',
      ],
      openSupabaseDashboard: 'Open Supabase Dashboard',
    },
    shortcutsModal: {
      title: 'Shortcuts & Quick Guide',
      groups: [
        {
          title: 'Navigation & View',
          items: [
            { key: 'Ctrl / Cmd + K', desc: 'Open Command Palette (jump to nodes, boards, Universe 3D, actions)' },
            { key: '?', desc: 'Open this Shortcuts & Quick Guide dialog' },
            { key: 'Double-click Node (3D)', desc: 'Smoothly fly camera to the node in 3D & open Focus Card' },
          ],
        },
        {
          title: 'Mindmap Authoring (2D)',
          items: [
            { key: 'Double-click / Double-tap (2D)', desc: 'Quickly create a new node at cursor position on 2D canvas' },
            { key: 'Right-click (2D)', desc: 'Open context menu (add node, LR / TB / Balanced layout, group)' },
            { key: 'Double-click Node (2D)', desc: 'Edit node title inline (auto-growing input)' },
            { key: '↑ / ↓ / ← / → (2D)', desc: 'Navigate seamlessly between parent, children, and sibling branches' },
            { key: 'Tab (2D & while editing)', desc: 'Commit current title and immediately chain a new child node' },
            { key: 'Enter (2D)', desc: 'Create a sibling node (or add a child branch when Root is selected)' },
            { key: 'Space (2D)', desc: 'Collapse or expand the selected node’s subtree' },
            { key: 'Drag onto Node', desc: 'Drop a node onto another node to reparent it cleanly' },
            { key: 'F / Ctrl+0 / + / -', desc: 'Fit graph to screen or zoom in / out' },
            { key: 'F2 (2D)', desc: 'Rename selected node' },
          ],
        },
        {
          title: 'Selection, Clipboard & History (2D & 3D)',
          items: [
            { key: 'Ctrl / Cmd + A (2D)', desc: 'Select all visible nodes on the active board' },
            { key: 'Ctrl / Cmd + Z', desc: 'Undo graph changes' },
            { key: 'Ctrl / Cmd + Y / Shift+Z', desc: 'Redo undone graph changes' },
            { key: 'Ctrl / Cmd + C / V / D (2D)', desc: 'Copy / Paste / Duplicate selected nodes' },
            { key: 'Shift + Drag (2D)', desc: 'Select multiple nodes at once for grouping or bulk edit' },
            { key: 'Ctrl / Cmd + G (2D)', desc: 'Group selected nodes into a container' },
            { key: 'Delete / Backspace', desc: 'Delete selected nodes (2D & 3D) or disconnect selected edge' },
            { key: 'Esc', desc: 'Exit Lasso / Presentation / Cancel rename / Clear selection' },
          ],
        },
        {
          title: 'Presentation Mode',
          items: [
            { key: '← / → / Space', desc: 'Navigate previous / next slide during Presentation Mode' },
          ],
        },
      ],
      footer:
        'All changes are saved automatically and can be synced across devices via Google Drive, OneDrive, Dropbox, WPS Drive, or cloud sync.',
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
        `Unable to save data in browser storage (${detail}). Changes are kept temporarily — please export JSON to back up.`,
    },
    authModal: {
      titleSignedOut: 'NodeVerse Account',
      titleProfile: 'Account Profile',
      tabLogin: 'Sign In',
      tabRegister: 'Sign Up',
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
      errEmailExists: 'An account with this email already exists.',
      errHandleExists: 'This @handle is already taken.',
      errInvalidCredentials: 'Invalid email/@handle or password.',
      errEmailNotConfirmed: 'Your email has not been confirmed yet. Please check your inbox to activate your account.',
      errRateLimited: 'Too many requests. Please wait a few minutes and try again.',
      errNetwork: 'Unable to reach the authentication server. Please check your network connection and try again.',
      roles: {
        guest: 'Guest',
        user: 'Member',
        admin: 'Admin',
      },
      adminRolePanelTitle: 'Role Management',
      adminRolePanelDesc: 'Grant or revoke administrator permissions for members.',
      promoteAdminBtn: 'Make Admin',
      demoteUserBtn: 'Set User',
      primaryAdminLabel: 'Primary Admin',
      errUnauthorizedRole: 'Only Admin accounts can change user roles.',
      errCannotDemotePrimary: 'The primary administrator account cannot be demoted.',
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
      recipientPlaceholder: 'e.g. @username or friend@example.com',
      quickPickUsers: 'Quick-pick registered users:',
      sendDirectBtn: 'Send Directly',
      linkShareHeading: 'Or create a share link & code',
      createLinkBtn: 'Create Share Link & Code',
      copyLink: 'Copy Link',
      copiedLink: 'Link Copied',
      copyCode: 'Copy Code',
      copiedCode: 'Copied',
      portableLinkNote: 'Share links embed the mindmap data directly so recipients can open it immediately in any browser.',
      publishToForumCta: 'Want to share publicly with everyone? Publish to Forum →',
      openByCodeHeading: 'Open Mindmap by Code or Share Link',
      codeOrLinkPlaceholder: 'Paste share code (NV-XXXXXX) or share link here...',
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
