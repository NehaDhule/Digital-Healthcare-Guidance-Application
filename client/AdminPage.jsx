import React, { useEffect, useMemo, useState } from 'react';
import adminService from './adminService';
import authService from './authService';

const REFRESH_INTERVAL_MS = 45000;

const DATE_PRESETS = [
	{ value: 'today', label: 'Today' },
	{ value: '7d', label: 'Last 7 days' },
	{ value: '30d', label: 'Last 30 days' },
	{ value: '90d', label: 'Last 90 days' },
	{ value: 'custom', label: 'Custom' },
];

const TAB_PATHS = {
	dashboard: '/admin/dashboard',
	users: '/admin/users',
	reports: '/admin/reports',
	notifications: '/admin/notifications',
	analytics: '/admin/analytics',
	settings: '/admin/settings',
	feedback: '/admin/feedback',
	security: '/admin/security-logs',
};

const metricCardBase = {
	borderRadius: 12,
	border: '1px solid #e2e8f0',
	background: '#ffffff',
	padding: '14px 16px',
	cursor: 'pointer',
	transition: 'transform 0.15s ease, box-shadow 0.15s ease',
};

const adminSectionTitleStyle = {
	marginTop: 0,
	marginBottom: 10,
	fontSize: 44,
	lineHeight: 1.08,
	fontWeight: 800,
	color: '#0f172a',
};

const PAGE_SIZE = 8;

const csvEscape = (value) => {
	const text = value === null || value === undefined ? '' : String(value);
	if (/[,"\n]/.test(text)) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
};

const downloadCsvFile = (fileName, rows) => {
	if (!rows.length) return;
	const csvContent = rows.map((row) => row.map((cell) => csvEscape(cell)).join(',')).join('\n');
	const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = fileName;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
};

function ChartBar({ label, value, max }) {
	const safeMax = Math.max(max, 1);
	const width = `${Math.max(6, Math.round((value / safeMax) * 100))}%`;
	return (
		<div style={{ marginBottom: 10 }}>
			<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', marginBottom: 4 }}>
				<span>{label}</span>
				<span>{value}</span>
			</div>
			<div style={{ height: 8, borderRadius: 999, background: '#e2e8f0' }}>
				<div style={{ height: '100%', width, borderRadius: 999, background: 'linear-gradient(90deg, #0ea5e9, #22c55e)' }} />
			</div>
		</div>
	);
}

function TrendLine({ points = [] }) {
	if (!points.length) {
		return <div style={{ color: '#64748b', fontSize: 13 }}>No trend data available for selected range.</div>;
	}

	const w = 360;
	const h = 120;
	const max = Math.max(...points.map((p) => p.value), 1);
	const min = Math.min(...points.map((p) => p.value), 0);
	const range = Math.max(max - min, 1);
	const stepX = points.length > 1 ? w / (points.length - 1) : w;
	const path = points
		.map((p, i) => {
			const x = i * stepX;
			const y = h - ((p.value - min) / range) * h;
			return `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
		})
		.join(' ');

	return (
		<div>
			<svg viewBox={`0 0 ${w} ${h}`} width="100%" height="120" preserveAspectRatio="none" style={{ display: 'block' }}>
				<path d={path} fill="none" stroke="#0ea5e9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
			</svg>
			<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#64748b', marginTop: 6 }}>
				{points.slice(0, 6).map((p) => (
					<span key={p.label}>{p.label}</span>
				))}
			</div>
		</div>
	);
}

const AdminPage = ({ activeSection = 'dashboard', onSectionNavigate }) => {
	const [dashboard, setDashboard] = useState(null);
	const [users, setUsers] = useState([]);
	const [reports, setReports] = useState(null);
	const [notifications, setNotifications] = useState([]);
	const [analytics, setAnalytics] = useState(null);
	const [feedbackItems, setFeedbackItems] = useState([]);
	const [security, setSecurity] = useState({ logins: [], events: [], audit: [] });
	const [settings, setSettings] = useState({ otpRequiredForAdmin: false, maintenanceMode: false });

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [lastUpdated, setLastUpdated] = useState(null);

	const [datePreset, setDatePreset] = useState('30d');
	const [customFrom, setCustomFrom] = useState('');
	const [customTo, setCustomTo] = useState('');

	const [userSearch, setUserSearch] = useState('');
	const [userSort, setUserSort] = useState('name');
	const [userPage, setUserPage] = useState(1);
	const [selectedUserIds, setSelectedUserIds] = useState([]);

	const [newNotification, setNewNotification] = useState({
		title: '',
		message: '',
		targetType: 'all',
		scheduleAt: '',
	});
	const [showNotificationPreview, setShowNotificationPreview] = useState(false);
	const [accountEmail, setAccountEmail] = useState('');
	const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
	const [securitySearch, setSecuritySearch] = useState('');
	const [securitySourceFilter, setSecuritySourceFilter] = useState('all');
	const [securitySeverityFilter, setSecuritySeverityFilter] = useState('all');
	const [securityWindowFilter, setSecurityWindowFilter] = useState('all');
	const [feedbackTypeFilter, setFeedbackTypeFilter] = useState('all');
	const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('all');
	const [feedbackSearch, setFeedbackSearch] = useState('');
	const [feedbackResponseDrafts, setFeedbackResponseDrafts] = useState({});

	const queryParams = useMemo(() => {
		if (datePreset === 'custom' && customFrom && customTo) {
			return { from: customFrom, to: customTo };
		}
		return { range: datePreset };
	}, [customFrom, customTo, datePreset]);

	const summaryCards = useMemo(() => {
		const summary = dashboard?.summary || {};
		return [
			{ label: 'Total Users', value: summary.totalUsers ?? users.length, section: 'users' },
			{ label: 'Active Users', value: summary.activeUsers ?? users.filter((u) => u.isActive).length, section: 'users' },
			{ label: 'Health Records', value: summary.totalHealthRecords ?? 0, section: 'reports' },
			{ label: 'Open Complaints', value: summary.openComplaints ?? feedbackItems.filter((f) => f.status !== 'resolved').length, section: 'feedback' },
		];
	}, [dashboard, feedbackItems, users]);

	const topAlerts = useMemo(() => {
		const highRisk = reports?.riskCounts?.high ?? 0;
		const openComplaints = feedbackItems.filter((f) => f.status !== 'resolved').length;
		const highSeveritySecurity = security.events.filter((e) => (e.severity || '').toLowerCase() === 'high').length;
		const dormantUsers = users.filter((u) => !u.isActive).length;

		const alerts = [
			{ id: 'high-risk', label: `${highRisk} high-risk reports`, section: 'reports', severity: highRisk > 0 ? 'high' : 'low' },
			{ id: 'open-complaints', label: `${openComplaints} unresolved complaints`, section: 'feedback', severity: openComplaints > 5 ? 'medium' : 'low' },
			{ id: 'security', label: `${highSeveritySecurity} high severity security events`, section: 'security', severity: highSeveritySecurity > 0 ? 'high' : 'low' },
			{ id: 'dormant', label: `${dormantUsers} inactive users`, section: 'users', severity: dormantUsers > 10 ? 'medium' : 'low' },
		];

		return alerts.filter((a) => a.label && !a.label.startsWith('0'));
	}, [feedbackItems, reports, security.events, users]);

	const filteredUsers = useMemo(() => {
		const q = userSearch.trim().toLowerCase();
		let next = users.filter((u) => !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q));

		if (userSort === 'recent') {
			next = [...next].sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
		} else if (userSort === 'status') {
			next = [...next].sort((a, b) => Number(b.isActive) - Number(a.isActive));
		} else {
			next = [...next].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
		}

		return next;
	}, [userSearch, userSort, users]);

	const paginatedUsers = useMemo(() => {
		const start = (userPage - 1) * PAGE_SIZE;
		return filteredUsers.slice(start, start + PAGE_SIZE);
	}, [filteredUsers, userPage]);

	const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));

	const safeNavigateSection = (section) => {
		if (onSectionNavigate) {
			onSectionNavigate(section);
		}
	};

	const run = async (task, successMessage) => {
		setError('');
		setNotice('');
		try {
			await task();
			if (successMessage) {
				setNotice(successMessage);
			}
		} catch (e) {
			setError(e.response?.data?.message || e.message || 'Operation failed');
		}
	};

	const loadAll = async ({ silent = false } = {}) => {
		if (!silent) {
			setLoading(true);
		}

		await run(async () => {
			const [d, u, r, n, a, f, logins, events, audit, s] = await Promise.all([
				adminService.getDashboard(queryParams),
				adminService.getUsers({ page: 1, limit: 100, ...queryParams }),
				adminService.getReports(queryParams),
				adminService.getNotifications(queryParams),
				adminService.getAnalytics(queryParams),
				adminService.getFeedback({ page: 1, limit: 100, ...queryParams }),
				adminService.getLoginActivity(queryParams),
				adminService.getSecurityEvents(queryParams),
				adminService.getAuditLogs(queryParams),
				adminService.getSettings(),
			]);

			setDashboard(d || null);
			setUsers(u?.data || []);
			setReports(r?.data || r || null);
			setNotifications(n?.data || []);
			setAnalytics(a?.data || a || null);
			setFeedbackItems(f?.data || []);
			setSecurity({ logins: logins?.data || [], events: events?.data || [], audit: audit?.data || [] });
			setSettings((prev) => ({
				...prev,
				otpRequiredForAdmin: Boolean(s?.data?.otpRequiredForAdmin),
				maintenanceMode: Boolean(s?.data?.maintenanceMode),
			}));
			setLastUpdated(new Date());
		});

		setLoading(false);
	};

	useEffect(() => {
		loadAll();
	}, [queryParams]);

	useEffect(() => {
		const id = window.setInterval(() => {
			loadAll({ silent: true });
		}, REFRESH_INTERVAL_MS);
		return () => window.clearInterval(id);
	}, [queryParams]);

	useEffect(() => {
		if (userPage > totalPages) {
			setUserPage(totalPages);
		}
	}, [totalPages, userPage]);

	useEffect(() => {
		try {
			const raw = window.localStorage.getItem('user');
			if (!raw) return;
			const parsed = JSON.parse(raw);
			setAccountEmail(parsed?.email || '');
		} catch (e) {
			// Ignore localStorage parse issues.
		}
	}, []);

	const toggleUserStatus = async (user) => {
		const action = user.isActive ? 'deactivate' : 'activate';
		const ok = window.confirm(`Confirm ${action} user ${user.name || user.email}?`);
		if (!ok) return;

		await run(async () => {
			await adminService.setUserStatus(user.id, !user.isActive);
			await loadAll({ silent: true });
		}, `User ${action}d successfully`);
	};

	const bulkSetStatus = async (isActive) => {
		if (!selectedUserIds.length) return;

		const ok = window.confirm(
			`Apply bulk action to ${selectedUserIds.length} users: ${isActive ? 'Activate' : 'Deactivate'}?`
		);
		if (!ok) return;

		await run(async () => {
			await Promise.all(selectedUserIds.map((id) => adminService.setUserStatus(id, isActive)));
			setSelectedUserIds([]);
			await loadAll({ silent: true });
		}, `Bulk action complete: ${isActive ? 'Activated' : 'Deactivated'} ${selectedUserIds.length} users`);
	};

	const quickResolveOldestComplaint = async () => {
		const pending = feedbackItems.find((item) => item.status !== 'resolved');
		if (!pending) {
			setNotice('No unresolved complaints to resolve.');
			return;
		}

		await run(async () => {
			await adminService.respondFeedback(pending._id, { adminResponse: 'Resolved from quick action panel', status: 'resolved' });
			await loadAll({ silent: true });
		}, 'Oldest complaint resolved');
	};

	const quickSendAlert = async () => {
		await run(async () => {
			await adminService.sendNotification({
				title: 'Important Health Platform Alert',
				message: 'Please review the latest health and security updates in your dashboard.',
				targetType: 'all',
			});
			await loadAll({ silent: true });
		}, 'Platform alert sent to all users');
	};

	const sendNotification = async () => {
	if (!newNotification.title || !newNotification.message) {
			setError('Notification title and message are required.');
			return;
		}

		await run(async () => {
			await adminService.sendNotification(newNotification);
			setNewNotification({ title: '', message: '', targetType: 'all', scheduleAt: '' });
			setShowNotificationPreview(false);
			await loadAll({ silent: true });
		}, 'Notification submitted');
	};

	const savePlatformSettings = async () => {
		await run(async () => {
			await adminService.saveSettings({
				otpRequiredForAdmin: Boolean(settings.otpRequiredForAdmin),
				maintenanceMode: Boolean(settings.maintenanceMode),
			});
			await loadAll({ silent: true });
		}, 'Platform settings updated');
	};

	const changeAccountEmail = async () => {
		const nextEmail = accountEmail.trim();
		if (!nextEmail) {
			setError('Email is required.');
			return;
		}

		await run(async () => {
			const response = await authService.updateAccountEmail(nextEmail);
			setAccountEmail(response?.user?.email || nextEmail);
		}, 'Email updated successfully');
	};

	const changeAccountPassword = async () => {
		if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmNewPassword) {
			setError('Please fill current password, new password, and confirm password.');
			return;
		}
		if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
			setError('New password and confirm password do not match.');
			return;
		}

		await run(async () => {
			await authService.updateAccountPassword(
				passwordForm.currentPassword,
				passwordForm.newPassword,
				passwordForm.confirmNewPassword
			);
			setPasswordForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
		}, 'Password changed successfully');
	};

	const analyticsTrend = useMemo(() => {
		const trendData = analytics?.dailyActiveUsers || analytics?.userGrowth || [];
		if (Array.isArray(trendData) && trendData.length) {
			return trendData.slice(-7).map((item, idx) => ({
				label: item.date || item.label || `D${idx + 1}`,
				value: Number(item.value ?? item.count ?? 0),
			}));
		}

		const fallback = [3, 5, 4, 7, 9, 8, 11];
		return fallback.map((v, i) => ({ label: `D${i + 1}`, value: v }));
	}, [analytics]);

	const diseaseBars = useMemo(() => {
		const data = analytics?.mostCommonDiseasesSearched || [];
		if (data.length) {
			return data.slice(0, 6).map((x) => ({ label: x.name, value: x.count }));
		}
		return [
			{ label: 'Diabetes', value: 18 },
			{ label: 'Hypertension', value: 14 },
			{ label: 'Heart Health', value: 11 },
			{ label: 'Thyroid', value: 9 },
		];
	}, [analytics]);

	const registeredUsersSorted = useMemo(() => {
		return [...users].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
	}, [users]);

	const reportsStats = useMemo(() => {
		const activeCount = users.filter((u) => u.isActive).length;
		const inactiveCount = users.length - activeCount;
		const highSeveritySecurity = security.events.filter((e) => (e.severity || '').toLowerCase() === 'high').length;
		const unresolvedFeedback = feedbackItems.filter((f) => f.status !== 'resolved').length;
		return {
			registered: users.length,
			active: activeCount,
			inactive: inactiveCount,
			highSeveritySecurity,
			unresolvedFeedback,
		};
	}, [feedbackItems, security.events, users]);

	const feedbackStats = useMemo(() => {
		const total = feedbackItems.length;
		const open = feedbackItems.filter((item) => ['open', 'in_progress'].includes(item.status)).length;
		const resolved = feedbackItems.filter((item) => item.status === 'resolved').length;
		const complaints = feedbackItems.filter((item) => item.type === 'complaint').length;
		return { total, open, resolved, complaints };
	}, [feedbackItems]);

	const filteredFeedbackItems = useMemo(() => {
		const q = feedbackSearch.trim().toLowerCase();
		return feedbackItems.filter((item) => {
			if (feedbackTypeFilter !== 'all' && item.type !== feedbackTypeFilter) return false;
			if (feedbackStatusFilter !== 'all' && item.status !== feedbackStatusFilter) return false;
			if (!q) return true;
			const haystack = [
				item.subject,
				item.message,
				item.adminResponse,
				item.userId?.name,
				item.userId?.email,
				item.type,
				item.status,
			]
				.join(' ')
				.toLowerCase();
			return haystack.includes(q);
		});
	}, [feedbackItems, feedbackSearch, feedbackStatusFilter, feedbackTypeFilter]);

	const saveFeedbackResponse = async (item) => {
		const id = item._id || item.id;
		const draftText = (feedbackResponseDrafts[id] || '').trim();
		if (!draftText) {
			setError('Response message is required.');
			return;
		}

		await run(async () => {
			await adminService.respondFeedback(id, {
				adminResponse: draftText,
				status: 'resolved',
			});
			setFeedbackResponseDrafts((prev) => ({ ...prev, [id]: '' }));
			await loadAll({ silent: true });
		}, 'Response sent to patient');
	};

	const markFeedbackInProgress = async (item) => {
		const id = item._id || item.id;
		await run(async () => {
			await adminService.respondFeedback(id, {
				adminResponse: item.adminResponse || '',
				status: 'in_progress',
			});
			await loadAll({ silent: true });
		}, 'Marked as in progress');
	};

	const normalizedSecurityRows = useMemo(() => {
		const loginRows = (security.logins || []).map((item, idx) => {
			const success = Boolean(item.success);
			const reason = String(item.reason || '').toLowerCase();
			const severity = success ? 'low' : (reason.includes('admin') || reason.includes('unauthorized') ? 'high' : 'medium');
			return {
				id: item._id || `login-${idx}`,
				source: 'login_activity',
				eventType: success ? 'login_success' : 'login_failed',
				severity,
				status: success ? 'success' : 'failure',
				actor: item.userId?.name || item.name || item.email || 'Unknown',
				email: item.email || item.userId?.email || '',
				ipAddress: item.ipAddress || '',
				details: item.reason || (success ? 'Login successful' : 'Login failed'),
				createdAt: item.createdAt,
			};
		});

		const eventRows = (security.events || []).map((item, idx) => ({
			id: item._id || `event-${idx}`,
			source: 'security_event',
			eventType: item.eventType || item.type || 'security_event',
			severity: String(item.severity || 'medium').toLowerCase(),
			status: item.status || 'recorded',
			actor: item.userId?.name || item.name || item.email || 'System',
			email: item.email || item.userId?.email || '',
			ipAddress: item.ipAddress || '',
			details: item.details || item.description || '',
			createdAt: item.createdAt,
		}));

		const auditRows = (security.audit || []).map((item, idx) => {
			const action = String(item.action || 'admin_action').toLowerCase();
			const isRisky = /delete|deactivate|security|settings|admin|role|password|maintenance|status/.test(action);
			const metadataText = item.metadata ? JSON.stringify(item.metadata) : '';
			return {
				id: item._id || `audit-${idx}`,
				source: 'admin_audit',
				eventType: item.action || 'admin_action',
				severity: isRisky ? 'high' : 'low',
				status: item.status || 'logged',
				actor: item.adminUserId?.name || item.admin || item.user || item.email || 'Admin',
				email: item.adminUserId?.email || item.email || '',
				ipAddress: item.ipAddress || '',
				details: item.details || metadataText || '',
				createdAt: item.createdAt,
			};
		});

		return [...loginRows, ...eventRows, ...auditRows].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
	}, [security.audit, security.events, security.logins]);

	const securityAlerts = useMemo(() => {
		const now = Date.now();
		const last24hRows = normalizedSecurityRows.filter((row) => {
			const ts = new Date(row.createdAt || 0).getTime();
			return ts > 0 && now - ts <= 24 * 60 * 60 * 1000;
		});
		const failedLogins24h = last24hRows.filter((row) => row.source === 'login_activity' && row.status === 'failure').length;
		const highSeverity24h = last24hRows.filter((row) => ['high', 'critical'].includes(row.severity)).length;
		const highRiskActions = last24hRows.filter((row) => row.source === 'admin_audit' && row.severity === 'high').length;
		const suspiciousIps = new Set(
			last24hRows
				.filter((row) => row.ipAddress && (row.status === 'failure' || ['high', 'critical'].includes(row.severity)))
				.map((row) => row.ipAddress)
		);
		return {
			failedLogins24h,
			highSeverity24h,
			highRiskActions,
			suspiciousIps24h: suspiciousIps.size,
		};
	}, [normalizedSecurityRows]);

	const filteredSecurityRows = useMemo(() => {
		const q = securitySearch.trim().toLowerCase();
		const now = Date.now();
		return normalizedSecurityRows.filter((row) => {
			if (securitySourceFilter !== 'all' && row.source !== securitySourceFilter) return false;
			if (securitySeverityFilter !== 'all' && row.severity !== securitySeverityFilter) return false;
			if (securityWindowFilter !== 'all') {
				const ts = new Date(row.createdAt || 0).getTime();
				if (!ts) return false;
				const diff = now - ts;
				if (securityWindowFilter === '24h' && diff > 24 * 60 * 60 * 1000) return false;
				if (securityWindowFilter === '7d' && diff > 7 * 24 * 60 * 60 * 1000) return false;
				if (securityWindowFilter === '30d' && diff > 30 * 24 * 60 * 60 * 1000) return false;
			}
			if (!q) return true;
			const haystack = [row.eventType, row.actor, row.email, row.ipAddress, row.details, row.status, row.source].join(' ').toLowerCase();
			return haystack.includes(q);
		});
	}, [normalizedSecurityRows, securitySearch, securitySourceFilter, securitySeverityFilter, securityWindowFilter]);

	const highRiskSecurityRows = useMemo(() => {
		return filteredSecurityRows.filter((row) => row.severity === 'high' || row.severity === 'critical').slice(0, 8);
	}, [filteredSecurityRows]);

	const exportRegisteredUsers = () => {
		const rows = [
			['User ID', 'Name', 'Email', 'Role', 'Status', 'Created At', 'Updated At'],
			...registeredUsersSorted.map((u) => [
				u.id || u._id || '',
				u.name || '',
				u.email || '',
				u.role || 'user',
				u.isActive ? 'Active' : 'Inactive',
				u.createdAt ? new Date(u.createdAt).toLocaleString() : '',
				u.updatedAt ? new Date(u.updatedAt).toLocaleString() : '',
			]),
		];
		downloadCsvFile(`registered_users_${new Date().toISOString().slice(0, 10)}.csv`, rows);
		setNotice('Registered users export downloaded. Open in Excel.');
	};

	const exportRegistrationSummary = () => {
		const rows = [
			['Metric', 'Count'],
			['Total Registered Users', reportsStats.registered],
			['Active Users', reportsStats.active],
			['Inactive Users', reportsStats.inactive],
			['High Severity Security Events', reportsStats.highSeveritySecurity],
			['Unresolved Feedback/Complaints', reportsStats.unresolvedFeedback],
			['Exported At', new Date().toLocaleString()],
		];
		downloadCsvFile(`registration_summary_${new Date().toISOString().slice(0, 10)}.csv`, rows);
		setNotice('Registration summary export downloaded.');
	};

	const exportSecurityEvents = () => {
		const rows = [
			['Event ID', 'Type', 'Severity', 'Details', 'Created At'],
			...(security.events || []).map((item) => [
				item._id || item.id || '',
				item.eventType || item.type || '',
				item.severity || 'info',
				item.details || item.description || '',
				item.createdAt ? new Date(item.createdAt).toLocaleString() : '',
			]),
		];
		downloadCsvFile(`security_events_${new Date().toISOString().slice(0, 10)}.csv`, rows);
		setNotice('Security events export downloaded.');
	};

	const exportAuditLogs = () => {
		const rows = [
			['Audit ID', 'Admin/User', 'Action', 'Resource', 'Status', 'Created At'],
			...(security.audit || []).map((item) => [
				item._id || item.id || '',
				item.admin || item.user || '',
				item.action || '',
				item.resource || item.entityType || '',
				item.status || 'logged',
				item.createdAt ? new Date(item.createdAt).toLocaleString() : '',
			]),
		];
		downloadCsvFile(`audit_logs_${new Date().toISOString().slice(0, 10)}.csv`, rows);
		setNotice('Audit logs export downloaded.');
	};

	const exportFeedbackReport = () => {
		const rows = [
			['Feedback ID', 'Type', 'Subject', 'Status', 'Message', 'Admin Response', 'Created At'],
			...(feedbackItems || []).map((item) => [
				item._id || item.id || '',
				item.type || 'feedback',
				item.subject || '',
				item.status || 'pending',
				item.message || '',
				item.adminResponse || '',
				item.createdAt ? new Date(item.createdAt).toLocaleString() : '',
			]),
		];
		downloadCsvFile(`feedback_report_${new Date().toISOString().slice(0, 10)}.csv`, rows);
		setNotice('Feedback report export downloaded.');
	};

	const exportSecurityLogReport = () => {
		const rows = [
			['Time', 'Event Type', 'Source', 'Severity', 'Status', 'User', 'Email', 'IP Address', 'Details'],
			...filteredSecurityRows.map((row) => [
				row.createdAt ? new Date(row.createdAt).toLocaleString() : '',
				row.eventType || '',
				row.source || '',
				row.severity || '',
				row.status || '',
				row.actor || '',
				row.email || '',
				row.ipAddress || '',
				row.details || '',
			]),
		];
		downloadCsvFile(`security_log_report_${new Date().toISOString().slice(0, 10)}.csv`, rows);
		setNotice('Security log report exported.');
	};

	const renderHeader = () => (
		<div style={{ marginBottom: 16 }}>
			<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
				<div>
					<h2 style={{ margin: 0, fontSize: 30, color: '#0f172a' }}>Admin Dashboard</h2>
				</div>
				<button
					onClick={() => loadAll()}
					style={{ border: '1px solid #cbd5e1', background: '#ffffff', padding: '9px 14px', borderRadius: 10, cursor: 'pointer', fontWeight: 600 }}
				>
					Refresh Now
				</button>
			</div>

			<div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
				<select
					value={datePreset}
					onChange={(e) => setDatePreset(e.target.value)}
					style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', background: '#fff' }}
				>
					{DATE_PRESETS.map((p) => (
						<option key={p.value} value={p.value}>{p.label}</option>
					))}
				</select>

				{datePreset === 'custom' && (
					<>
						<input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }} />
						<input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }} />
					</>
				)}

				<span style={{ color: '#64748b', fontSize: 13 }}>
					Auto-refresh every 45s {lastUpdated ? `| Last updated ${lastUpdated.toLocaleTimeString()}` : ''}
				</span>
			</div>
		</div>
	);

	const renderSummaryCards = () => (
		<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
			{summaryCards.map((card) => (
				<div
					key={card.label}
					style={metricCardBase}
					onClick={() => safeNavigateSection(card.section)}
					title={`Open ${card.section}`}
				>
					<div style={{ fontSize: 13, color: '#64748b' }}>{card.label}</div>
					<div style={{ fontWeight: 800, fontSize: 30, color: '#0f172a' }}>{card.value}</div>
					<div style={{ marginTop: 6, fontSize: 12, color: '#0ea5e9', fontWeight: 600 }}>View details</div>
				</div>
			))}
		</div>
	);

	const renderTopAlerts = () => (
		<div style={{ marginBottom: 16 }}>
			<div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>Top Alerts</div>
			<div style={{ display: 'grid', gap: 8 }}>
				{topAlerts.length === 0 && (
					<div style={{ background: '#ecfdf5', border: '1px solid #86efac', borderRadius: 8, padding: '8px 12px', color: '#166534', fontSize: 14 }}>
						No critical alerts in this period.
					</div>
				)}
				{topAlerts.map((alert) => (
					<button
						key={alert.id}
						onClick={() => safeNavigateSection(alert.section)}
						style={{
							textAlign: 'left',
							border: '1px solid #e2e8f0',
							borderLeft: `5px solid ${alert.severity === 'high' ? '#ef4444' : alert.severity === 'medium' ? '#f59e0b' : '#22c55e'}`,
							borderRadius: 8,
							background: '#fff',
							padding: '10px 12px',
							cursor: 'pointer',
						}}
					>
						{alert.label}
					</button>
				))}
			</div>
		</div>
	);

	const renderQuickActions = () => (
		<div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, marginBottom: 20 }}>
			<h4 style={{ marginTop: 0, marginBottom: 12 }}>Quick Actions</h4>
			<div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
				<button onClick={quickResolveOldestComplaint} style={{ border: 0, background: '#f59e0b', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Resolve Oldest Complaint</button>
				<button onClick={quickSendAlert} style={{ border: 0, background: '#ef4444', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Send Emergency Alert</button>
				<button onClick={() => safeNavigateSection('security')} style={{ border: 0, background: '#334155', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Review Security Events</button>
			</div>
		</div>
	);

	const renderUsersSection = () => (
		<div>
			<h3 style={adminSectionTitleStyle}>Users Management</h3>

			<div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 10, marginBottom: 12 }}>
				<input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search by name or email" style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }} />
				<select value={userSort} onChange={(e) => setUserSort(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
					<option value="name">Sort: Name</option>
					<option value="status">Sort: Status</option>
					<option value="recent">Sort: Recently Updated</option>
				</select>
				<button onClick={() => loadAll({ silent: true })} style={{ border: '1px solid #cbd5e1', background: '#fff', borderRadius: 8, padding: '8px 10px', cursor: 'pointer' }}>Reload</button>
			</div>

			<div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
				<button onClick={() => bulkSetStatus(true)} disabled={!selectedUserIds.length} style={{ border: 0, background: selectedUserIds.length ? '#16a34a' : '#cbd5e1', color: '#fff', borderRadius: 8, padding: '8px 10px', cursor: selectedUserIds.length ? 'pointer' : 'not-allowed' }}>Activate Selected</button>
				<button onClick={() => bulkSetStatus(false)} disabled={!selectedUserIds.length} style={{ border: 0, background: selectedUserIds.length ? '#dc2626' : '#cbd5e1', color: '#fff', borderRadius: 8, padding: '8px 10px', cursor: selectedUserIds.length ? 'pointer' : 'not-allowed' }}>Deactivate Selected</button>
			</div>

			<div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
				<table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
					<thead>
						<tr style={{ background: '#f8fafc' }}>
							<th style={{ padding: 10, textAlign: 'left' }}>
								<input
									type="checkbox"
									checked={paginatedUsers.length > 0 && paginatedUsers.every((u) => selectedUserIds.includes(u.id))}
									onChange={(e) => {
										if (e.target.checked) {
											setSelectedUserIds((prev) => Array.from(new Set([...prev, ...paginatedUsers.map((u) => u.id)])));
										} else {
											const set = new Set(paginatedUsers.map((u) => u.id));
											setSelectedUserIds((prev) => prev.filter((id) => !set.has(id)));
										}
									}}
								/>
							</th>
							<th style={{ padding: 10, textAlign: 'left' }}>Name</th>
							<th style={{ padding: 10, textAlign: 'left' }}>Email</th>
							<th style={{ padding: 10, textAlign: 'left' }}>Role</th>
							<th style={{ padding: 10, textAlign: 'left' }}>Status</th>
							<th style={{ padding: 10, textAlign: 'left' }}>Actions</th>
						</tr>
					</thead>
					<tbody>
						{paginatedUsers.map((u) => (
							<tr key={u.id} style={{ borderTop: '1px solid #e2e8f0' }}>
								<td style={{ padding: 10 }}>
									<input
										type="checkbox"
										checked={selectedUserIds.includes(u.id)}
										onChange={(e) => {
											setSelectedUserIds((prev) =>
												e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
											);
										}}
									/>
								</td>
								<td style={{ padding: 10, fontWeight: 600 }}>{u.name || 'N/A'}</td>
								<td style={{ padding: 10 }}>{u.email || 'N/A'}</td>
								<td style={{ padding: 10 }}>{u.role || 'user'}</td>
								<td style={{ padding: 10 }}>
									<span style={{ color: u.isActive ? '#166534' : '#991b1b', fontWeight: 700 }}>{u.isActive ? 'Active' : 'Inactive'}</span>
								</td>
								<td style={{ padding: 10 }}>
									<button onClick={() => toggleUserStatus(u)} style={{ border: 0, background: u.isActive ? '#f97316' : '#16a34a', color: '#fff', borderRadius: 6, padding: '6px 8px', cursor: 'pointer' }}>
										{u.isActive ? 'Deactivate' : 'Activate'}
									</button>
								</td>
							</tr>
						))}
						{!paginatedUsers.length && (
							<tr>
								<td colSpan={6} style={{ padding: 18, textAlign: 'center', color: '#64748b' }}>No users match current filters.</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>

			<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, alignItems: 'center' }}>
				<div style={{ color: '#64748b', fontSize: 13 }}>{filteredUsers.length} users found</div>
				<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
					<button onClick={() => setUserPage((p) => Math.max(1, p - 1))} disabled={userPage === 1} style={{ border: '1px solid #cbd5e1', background: '#fff', borderRadius: 8, padding: '6px 10px', cursor: userPage === 1 ? 'not-allowed' : 'pointer' }}>Prev</button>
					<span style={{ fontSize: 13 }}>Page {userPage} / {totalPages}</span>
					<button onClick={() => setUserPage((p) => Math.min(totalPages, p + 1))} disabled={userPage === totalPages} style={{ border: '1px solid #cbd5e1', background: '#fff', borderRadius: 8, padding: '6px 10px', cursor: userPage === totalPages ? 'not-allowed' : 'pointer' }}>Next</button>
				</div>
			</div>
		</div>
	);

	const renderAnalyticsSection = () => {
		const maxBar = Math.max(...diseaseBars.map((d) => d.value), 1);
		return (
			<div>
				<h3 style={adminSectionTitleStyle}>Analytics Dashboard</h3>
				<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 14 }}>
					<div style={{ border: '1px solid #bae6fd', background: '#f0f9ff', borderRadius: 10, padding: 14 }}>
						<div style={{ fontSize: 13, color: '#0369a1', fontWeight: 600 }}>Total Users</div>
						<div style={{ fontSize: 28, fontWeight: 800 }}>{analytics?.totalUsers ?? users.length}</div>
					</div>
					<div style={{ border: '1px solid #bbf7d0', background: '#f0fdf4', borderRadius: 10, padding: 14 }}>
						<div style={{ fontSize: 13, color: '#166534', fontWeight: 600 }}>Active Users (Period)</div>
						<div style={{ fontSize: 28, fontWeight: 800 }}>{analytics?.activeUsers ?? users.filter((u) => u.isActive).length}</div>
					</div>
				</div>

				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 14 }}>
					<div style={{ fontWeight: 700, marginBottom: 10 }}>User Activity Trend</div>
					<TrendLine points={analyticsTrend} />
				</div>

				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
					<div style={{ fontWeight: 700, marginBottom: 10 }}>Most Common Health Searches</div>
					{diseaseBars.map((item) => (
						<ChartBar key={item.label} label={item.label} value={item.value} max={maxBar} />
					))}
				</div>
			</div>
		);
	};

	const renderNotificationsSection = () => (
		<div>
			<h3 style={adminSectionTitleStyle}>Notification Center</h3>
			<div style={{ display: 'grid', gap: 10, maxWidth: 720, marginBottom: 14 }}>
				<select
					value={newNotification.targetType}
					onChange={(e) => setNewNotification((p) => ({ ...p, targetType: e.target.value }))}
					style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
				>
					<option value="all">All Users</option>
					<option value="active">Active Users</option>
					<option value="highRisk">High Risk Users</option>
					<option value="specific">Specific Segment</option>
				</select>
				<input
					value={newNotification.title}
					onChange={(e) => setNewNotification((p) => ({ ...p, title: e.target.value }))}
					placeholder="Notification title"
					style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
				/>
				<textarea
					value={newNotification.message}
					onChange={(e) => setNewNotification((p) => ({ ...p, message: e.target.value }))}
					placeholder="Notification message"
					rows={4}
					style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontFamily: 'inherit' }}
				/>
				<input
					type="datetime-local"
					value={newNotification.scheduleAt}
					onChange={(e) => setNewNotification((p) => ({ ...p, scheduleAt: e.target.value }))}
					style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
				/>
			</div>

			<div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
				<button onClick={() => setShowNotificationPreview((s) => !s)} style={{ border: '1px solid #cbd5e1', background: '#fff', borderRadius: 8, padding: '8px 10px', cursor: 'pointer' }}>Toggle Preview</button>
				<button onClick={sendNotification} style={{ border: 0, background: '#0ea5e9', color: '#fff', borderRadius: 8, padding: '8px 10px', cursor: 'pointer' }}>Send / Schedule</button>
			</div>

			{showNotificationPreview && (
				<div style={{ border: '1px solid #bae6fd', background: '#f0f9ff', borderRadius: 10, padding: 14, maxWidth: 720, marginBottom: 16 }}>
					<div style={{ fontSize: 12, color: '#0369a1', marginBottom: 4 }}>Preview</div>
					<div style={{ fontWeight: 700, marginBottom: 4 }}>{newNotification.title || 'Untitled notification'}</div>
					<div style={{ color: '#334155', marginBottom: 6 }}>{newNotification.message || 'No message yet.'}</div>
					<div style={{ fontSize: 12, color: '#64748b' }}>
						Target: {newNotification.targetType} {newNotification.scheduleAt ? `| Scheduled: ${new Date(newNotification.scheduleAt).toLocaleString()}` : '| Send immediately'}
					</div>
				</div>
			)}

			<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
				<div style={{ fontWeight: 700, marginBottom: 8 }}>Recent Notifications ({notifications.length})</div>
				<div style={{ display: 'grid', gap: 8 }}>
					{notifications.slice(0, 8).map((n, idx) => (
						<div key={n._id || idx} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
							<div style={{ fontWeight: 600 }}>{n.title || 'Untitled'}</div>
							<div style={{ color: '#64748b', fontSize: 13 }}>{n.message || 'No message'}</div>
						</div>
					))}
					{!notifications.length && <div style={{ color: '#64748b' }}>No notifications yet.</div>}
				</div>
			</div>
		</div>
	);

	const renderReportsAuditSection = () => (
		<div>
			<h3 style={adminSectionTitleStyle}>Reports & Audit Center</h3>
			<div style={{ color: '#64748b', fontSize: 14, marginBottom: 14 }}>
				Download Excel-compatible reports for users, audit logs, and security monitoring.
			</div>

			<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 14 }}>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Registered Users</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a' }}>{reportsStats.registered}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>High Severity Security</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#991b1b' }}>{reportsStats.highSeveritySecurity}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Unresolved Complaints</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#b45309' }}>{reportsStats.unresolvedFeedback}</div>
				</div>
			</div>

			<div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
				<button onClick={exportRegisteredUsers} style={{ border: 0, background: '#0ea5e9', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Export Registered Users</button>
				<button onClick={exportRegistrationSummary} style={{ border: 0, background: '#16a34a', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Export Registration Summary</button>
				<button onClick={exportSecurityEvents} style={{ border: 0, background: '#f59e0b', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Export Security Events</button>
				<button onClick={exportAuditLogs} style={{ border: 0, background: '#334155', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Export Audit Logs</button>
				<button onClick={exportFeedbackReport} style={{ border: 0, background: '#7c3aed', color: '#fff', borderRadius: 8, padding: '9px 12px', cursor: 'pointer' }}>Export Feedback Report</button>
			</div>

			<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, background: '#fff' }}>
				<div style={{ fontWeight: 700, marginBottom: 10 }}>Latest Registered Users</div>
				<div style={{ overflowX: 'auto' }}>
					<table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
						<thead>
							<tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
								<th style={{ padding: 8, textAlign: 'left' }}>Name</th>
								<th style={{ padding: 8, textAlign: 'left' }}>Email</th>
								<th style={{ padding: 8, textAlign: 'left' }}>Role</th>
								<th style={{ padding: 8, textAlign: 'left' }}>Status</th>
								<th style={{ padding: 8, textAlign: 'left' }}>Registered At</th>
							</tr>
						</thead>
						<tbody>
							{registeredUsersSorted.slice(0, 10).map((u) => (
								<tr key={u.id || u._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
									<td style={{ padding: 8 }}>{u.name || 'N/A'}</td>
									<td style={{ padding: 8 }}>{u.email || 'N/A'}</td>
									<td style={{ padding: 8 }}>{u.role || 'user'}</td>
									<td style={{ padding: 8, color: u.isActive ? '#166534' : '#991b1b', fontWeight: 700 }}>{u.isActive ? 'Active' : 'Inactive'}</td>
									<td style={{ padding: 8 }}>{u.createdAt ? new Date(u.createdAt).toLocaleString() : 'N/A'}</td>
								</tr>
							))}
							{registeredUsersSorted.length === 0 && (
								<tr>
									<td colSpan={5} style={{ padding: 10, textAlign: 'center', color: '#64748b' }}>
										No registration data found for selected date range.
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);

	const renderFeedbackSection = () => (
		<div>
			<h3 style={adminSectionTitleStyle}>Feedback & Patient Queries</h3>
			<div style={{ color: '#64748b', fontSize: 14, marginBottom: 14 }}>
				Patients submit platform feedback and queries here. Admin can review and respond directly.
			</div>

			<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 14 }}>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Total Tickets</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a' }}>{feedbackStats.total}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Open / In Progress</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#b45309' }}>{feedbackStats.open}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Resolved</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#166534' }}>{feedbackStats.resolved}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Queries / Complaints</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#9d174d' }}>{feedbackStats.complaints}</div>
				</div>
			</div>

			<div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 10, marginBottom: 12 }}>
				<input
					value={feedbackSearch}
					onChange={(e) => setFeedbackSearch(e.target.value)}
					placeholder="Search by subject, message, patient name or email"
					style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
				/>
				<select value={feedbackTypeFilter} onChange={(e) => setFeedbackTypeFilter(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
					<option value="all">All Types</option>
					<option value="feedback">Feedback</option>
					<option value="complaint">Query / Complaint</option>
				</select>
				<select value={feedbackStatusFilter} onChange={(e) => setFeedbackStatusFilter(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
					<option value="all">All Status</option>
					<option value="open">Open</option>
					<option value="in_progress">In Progress</option>
					<option value="resolved">Resolved</option>
					<option value="closed">Closed</option>
				</select>
			</div>

			<div style={{ display: 'grid', gap: 10 }}>
				{filteredFeedbackItems.map((item) => {
					const id = item._id || item.id;
					const responseValue = feedbackResponseDrafts[id] ?? item.adminResponse ?? '';
					return (
						<div key={id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#fff', padding: 12 }}>
							<div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
								<div>
									<div style={{ fontWeight: 700 }}>{item.subject || 'Untitled'}</div>
									<div style={{ color: '#64748b', fontSize: 13 }}>
										{item.type || 'feedback'} | status: {item.status || 'open'} | {item.userId?.name || 'Unknown patient'} ({item.userId?.email || 'no email'})
									</div>
								</div>
								<div style={{ color: '#64748b', fontSize: 12 }}>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</div>
							</div>

							<div style={{ color: '#334155', marginBottom: 10 }}>{item.message || 'No message provided.'}</div>

							<textarea
								value={responseValue}
								onChange={(e) => setFeedbackResponseDrafts((prev) => ({ ...prev, [id]: e.target.value }))}
								placeholder="Write admin response"
								rows={3}
								style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', marginBottom: 8, fontFamily: 'inherit' }}
							/>

							<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
								<button onClick={() => markFeedbackInProgress(item)} style={{ border: 0, background: '#f59e0b', color: '#fff', borderRadius: 8, padding: '7px 10px', cursor: 'pointer' }}>
									Mark In Progress
								</button>
								<button onClick={() => saveFeedbackResponse(item)} style={{ border: 0, background: '#0ea5e9', color: '#fff', borderRadius: 8, padding: '7px 10px', cursor: 'pointer' }}>
									Send Response & Resolve
								</button>
							</div>
						</div>
					);
				})}
				{filteredFeedbackItems.length === 0 && <div style={{ color: '#64748b' }}>No feedback/query records found.</div>}
			</div>
		</div>
	);

	const renderSettingsSection = () => (
		<div>
			<h3 style={adminSectionTitleStyle}>Admin Settings</h3>
			<div style={{ color: '#64748b', fontSize: 14, marginBottom: 14 }}>
				Manage platform toggles and your account credentials.
			</div>

			<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 14, background: '#fff' }}>
				<div style={{ fontWeight: 700, marginBottom: 10 }}>Platform Controls</div>
				<div style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
					<label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#334155' }}>
						<input
							type="checkbox"
							checked={Boolean(settings.maintenanceMode)}
							onChange={(e) => setSettings((prev) => ({ ...prev, maintenanceMode: e.target.checked }))}
						/>
						Enable maintenance mode
					</label>
					<label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#334155' }}>
						<input
							type="checkbox"
							checked={Boolean(settings.otpRequiredForAdmin)}
							onChange={(e) => setSettings((prev) => ({ ...prev, otpRequiredForAdmin: e.target.checked }))}
						/>
						Require OTP for admin login
					</label>
				</div>
				<button onClick={savePlatformSettings} style={{ border: 0, background: '#0ea5e9', color: '#fff', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' }}>
					Save Platform Settings
				</button>
			</div>

			<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, marginBottom: 14, background: '#fff' }}>
				<div style={{ fontWeight: 700, marginBottom: 8 }}>Basic Account Settings</div>
				<div style={{ color: '#64748b', fontSize: 13, marginBottom: 10 }}>
					For admin users, email updates may be restricted by server policy.
				</div>
				<div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
					<input
						value={accountEmail}
						onChange={(e) => setAccountEmail(e.target.value)}
						placeholder="Admin email"
						style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
					/>
					<button onClick={changeAccountEmail} style={{ border: 0, background: '#16a34a', color: '#fff', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' }}>
						Change Email
					</button>
				</div>
			</div>

			<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 14, background: '#fff' }}>
				<div style={{ fontWeight: 700, marginBottom: 10 }}>Change Password</div>
				<div style={{ display: 'grid', gap: 10, maxWidth: 540 }}>
					<input
						type="password"
						value={passwordForm.currentPassword}
						onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
						placeholder="Current password"
						style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
					/>
					<input
						type="password"
						value={passwordForm.newPassword}
						onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
						placeholder="New password"
						style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
					/>
					<input
						type="password"
						value={passwordForm.confirmNewPassword}
						onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmNewPassword: e.target.value }))}
						placeholder="Confirm new password"
						style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
					/>
					<button onClick={changeAccountPassword} style={{ border: 0, background: '#334155', color: '#fff', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', width: 'fit-content' }}>
						Update Password
					</button>
				</div>
			</div>
		</div>
	);

	const renderSecuritySection = () => (
		<div>
			<h3 style={adminSectionTitleStyle}>Security Logs</h3>
			<div style={{ color: '#64748b', fontSize: 14, marginBottom: 14 }}>
				Monitor authentication activity, suspicious behavior, and high-risk admin actions.
			</div>

			<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 14 }}>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Failed Logins (24h)</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#991b1b' }}>{securityAlerts.failedLogins24h}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>High Severity (24h)</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#b45309' }}>{securityAlerts.highSeverity24h}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>High-Risk Actions (24h)</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#7c2d12' }}>{securityAlerts.highRiskActions}</div>
				</div>
				<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
					<div style={{ fontSize: 12, color: '#64748b' }}>Suspicious IPs (24h)</div>
					<div style={{ fontSize: 26, fontWeight: 800, color: '#1d4ed8' }}>{securityAlerts.suspiciousIps24h}</div>
				</div>
			</div>

			<div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) auto auto auto auto', gap: 10, marginBottom: 12 }}>
				<input
					value={securitySearch}
					onChange={(e) => setSecuritySearch(e.target.value)}
					placeholder="Search event, user, email, IP, details"
					style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}
				/>
				<select value={securitySourceFilter} onChange={(e) => setSecuritySourceFilter(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
					<option value="all">All Sources</option>
					<option value="login_activity">Login Activity</option>
					<option value="security_event">Security Events</option>
					<option value="admin_audit">Admin Audit</option>
				</select>
				<select value={securitySeverityFilter} onChange={(e) => setSecuritySeverityFilter(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
					<option value="all">All Severity</option>
					<option value="low">Low</option>
					<option value="medium">Medium</option>
					<option value="high">High</option>
					<option value="critical">Critical</option>
				</select>
				<select value={securityWindowFilter} onChange={(e) => setSecurityWindowFilter(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px' }}>
					<option value="all">All Time</option>
					<option value="24h">Last 24h</option>
					<option value="7d">Last 7d</option>
					<option value="30d">Last 30d</option>
				</select>
				<button onClick={exportSecurityLogReport} style={{ border: 0, background: '#334155', color: '#fff', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' }}>Export CSV</button>
			</div>

			<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 12, background: '#fff' }}>
				<div style={{ fontWeight: 700, marginBottom: 8 }}>High-Risk Actions</div>
				<div style={{ display: 'grid', gap: 8 }}>
					{highRiskSecurityRows.map((row) => (
						<div key={`risk-${row.id}`} style={{ border: '1px solid #fee2e2', borderRadius: 8, padding: 10, background: '#fff7ed' }}>
							<div style={{ fontWeight: 700, color: '#9a3412' }}>{row.eventType}</div>
							<div style={{ color: '#64748b', fontSize: 12 }}>{row.actor || 'Unknown'} | {row.ipAddress || 'No IP'} | {row.createdAt ? new Date(row.createdAt).toLocaleString() : 'Unknown time'}</div>
							{row.details && <div style={{ color: '#334155', marginTop: 4, fontSize: 13 }}>{row.details}</div>}
						</div>
					))}
					{!highRiskSecurityRows.length && <div style={{ color: '#64748b' }}>No high-risk events for current filters.</div>}
				</div>
			</div>

			<div style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#fff', overflowX: 'auto' }}>
				<table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
					<thead>
						<tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
							<th style={{ padding: 8, textAlign: 'left' }}>Time</th>
							<th style={{ padding: 8, textAlign: 'left' }}>Event</th>
							<th style={{ padding: 8, textAlign: 'left' }}>Source</th>
							<th style={{ padding: 8, textAlign: 'left' }}>Severity</th>
							<th style={{ padding: 8, textAlign: 'left' }}>Status</th>
							<th style={{ padding: 8, textAlign: 'left' }}>User</th>
							<th style={{ padding: 8, textAlign: 'left' }}>Email</th>
							<th style={{ padding: 8, textAlign: 'left' }}>IP</th>
							<th style={{ padding: 8, textAlign: 'left' }}>Details</th>
						</tr>
					</thead>
					<tbody>
						{filteredSecurityRows.slice(0, 150).map((row) => (
							<tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
								<td style={{ padding: 8, whiteSpace: 'nowrap' }}>{row.createdAt ? new Date(row.createdAt).toLocaleString() : ''}</td>
								<td style={{ padding: 8 }}>{row.eventType}</td>
								<td style={{ padding: 8 }}>{row.source}</td>
								<td style={{ padding: 8 }}>
									<span style={{
										padding: '2px 8px',
										borderRadius: 999,
										fontWeight: 700,
										fontSize: 11,
										color: row.severity === 'high' || row.severity === 'critical' ? '#991b1b' : row.severity === 'medium' ? '#92400e' : '#166534',
										background: row.severity === 'high' || row.severity === 'critical' ? '#fee2e2' : row.severity === 'medium' ? '#fef3c7' : '#dcfce7',
									}}>
										{row.severity}
									</span>
								</td>
								<td style={{ padding: 8 }}>{row.status}</td>
								<td style={{ padding: 8 }}>{row.actor || 'N/A'}</td>
								<td style={{ padding: 8 }}>{row.email || 'N/A'}</td>
								<td style={{ padding: 8 }}>{row.ipAddress || 'N/A'}</td>
								<td style={{ padding: 8, maxWidth: 340 }}>{row.details || 'N/A'}</td>
							</tr>
						))}
						{filteredSecurityRows.length === 0 && (
							<tr>
								<td colSpan={9} style={{ padding: 12, textAlign: 'center', color: '#64748b' }}>No security logs found for selected filters.</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>
		</div>
	);

	const renderSimpleSection = (title, count, color = '#0ea5e9') => (
		<div>
			<h3 style={adminSectionTitleStyle}>{title}</h3>
			<div style={{ border: '1px solid #e2e8f0', borderLeft: `5px solid ${color}`, borderRadius: 10, padding: 16, background: '#fff' }}>
				<div style={{ color: '#64748b', fontSize: 14 }}>Live records in selected range</div>
				<div style={{ fontSize: 32, fontWeight: 800 }}>{count}</div>
			</div>
		</div>
	);

	if (loading) {
		return (
			<div>
				{(activeSection === 'dashboard' || !TAB_PATHS[activeSection]) && renderHeader()}
				<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
					{Array.from({ length: 4 }).map((_, i) => (
						<div key={i} style={{ borderRadius: 12, border: '1px solid #e2e8f0', background: '#f1f5f9', height: 96 }} />
					))}
				</div>
				<div style={{ marginTop: 12, borderRadius: 12, border: '1px solid #e2e8f0', background: '#f1f5f9', height: 190 }} />
			</div>
		);
	}

	return (
		<div>
			{(activeSection === 'dashboard' || !TAB_PATHS[activeSection]) && renderHeader()}

			{error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '10px 12px', borderRadius: 10, marginBottom: 12 }}>{error}</div>}
			{notice && <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: '10px 12px', borderRadius: 10, marginBottom: 12 }}>{notice}</div>}

			{(activeSection === 'dashboard' || !TAB_PATHS[activeSection]) && (
				<>
					{renderSummaryCards()}
					{renderTopAlerts()}
					{renderQuickActions()}
					<div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
						<div style={{ fontWeight: 700, marginBottom: 8 }}>Dashboard Notes</div>
						<div style={{ color: '#475569' }}>Click cards and alerts to drill into users, reports, feedback, and security details.</div>
					</div>
				</>
			)}

			{activeSection === 'users' && renderUsersSection()}
			{activeSection === 'reports' && renderReportsAuditSection()}
			{activeSection === 'notifications' && renderNotificationsSection()}
			{activeSection === 'analytics' && renderAnalyticsSection()}
			{activeSection === 'settings' && renderSettingsSection()}
			{activeSection === 'feedback' && renderFeedbackSection()}
			{activeSection === 'security' && renderSecuritySection()}
		</div>
	);
};

export default AdminPage;
