import React, { useState, useEffect } from 'react';
import { 
  UploadCloud, 
  CheckCircle, 
  AlertTriangle, 
  Plus, 
  Search, 
  Trash2, 
  X, 
  Loader2, 
  Filter, 
  Link as LinkIcon,
  ChevronDown, 
  ChevronUp, 
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  FileText,
  Edit3,
  Layers,
  FolderPlus,
  Bookmark,
  Users
} from 'lucide-react';

export default function ContactsManager() {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [uploading, setUploading] = useState(false);

  // Tab View Mode: 'all' | 'lists'
  const [activeTab, setActiveTab] = useState('all');

  // Contact Lists / Audience Segments State
  const [contactLists, setContactLists] = useState([]);
  const [selectedListFilter, setSelectedListFilter] = useState('');
  const [activeListDetail, setActiveListDetail] = useState(null);
  const [showCreateListModal, setShowCreateListModal] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [isCreatingList, setIsCreatingList] = useState(false);
  const [uploadTargetListId, setUploadTargetListId] = useState('');
  const [showAddToListModal, setShowAddToListModal] = useState(false);
  const [targetListForBulkAdd, setTargetListForBulkAdd] = useState('');
  const [isAddingToList, setIsAddingToList] = useState(false);

  // Pagination state for handling large contact volumes smoothly
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Manual contact form state
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [stage, setStage] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  // Edit contact state
  const [editingContact, setEditingContact] = useState(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStage, setEditStage] = useState('');
  const [editLinkedinUrl, setEditLinkedinUrl] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Selection and Delete states
  const [selectedIds, setSelectedIds] = useState([]);
  const [contactToDelete, setContactToDelete] = useState(null);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast / Status notification
  const [toast, setToast] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    fetchContacts();
    fetchContactLists();
  }, []);

  const fetchContacts = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/contacts`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setContacts(data);
      }
    } catch (err) {
      console.error('Error fetching contacts:', err);
      showToast('error', 'Failed to load contacts database.');
    } finally {
      setLoading(false);
    }
  };

  const fetchContactLists = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/contact-lists`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setContactLists(data);
      }
    } catch (err) {
      console.error('Error fetching contact lists:', err);
    }
  };

  const handleCreateList = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newListName.trim()) return;
    setIsCreatingList(true);
    try {
      const res = await fetch(`${API_BASE}/api/contact-lists`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newListName.trim(), description: newListDesc.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        showToast('success', `Contact List "${newListName}" created!`);
        setNewListName('');
        setNewListDesc('');
        setShowCreateListModal(false);
        fetchContactLists();
      } else {
        showToast('error', data.detail || 'Failed to create list.');
      }
    } catch (err) {
      showToast('error', 'Network error creating list.');
    } finally {
      setIsCreatingList(false);
    }
  };

  const handleDeleteList = async (listId, listName) => {
    if (!window.confirm(`Are you sure you want to delete "${listName}"?`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/contact-lists/${listId}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('success', `List "${listName}" deleted.`);
        if (selectedListFilter === String(listId)) {
          handleClearListFilter();
        }
        fetchContactLists();
      }
    } catch (err) {
      showToast('error', 'Failed to delete list.');
    }
  };

  const handleAddSelectedToList = async () => {
    if (!targetListForBulkAdd || selectedIds.length === 0) return;
    setIsAddingToList(true);
    try {
      const res = await fetch(`${API_BASE}/api/contact-lists/${targetListForBulkAdd}/contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact_ids: selectedIds })
      });
      const data = await res.json();
      if (res.ok) {
        const listObj = contactLists.find(l => String(l.id) === String(targetListForBulkAdd));
        showToast('success', `Added ${selectedIds.length} contact(s) to "${listObj?.name || 'List'}".`);
        setShowAddToListModal(false);
        setTargetListForBulkAdd('');
        setSelectedIds([]);
        fetchContactLists();
      } else {
        showToast('error', data.detail || 'Failed to add contacts to list.');
      }
    } catch (err) {
      showToast('error', 'Network error adding contacts to list.');
    } finally {
      setIsAddingToList(false);
    }
  };

  const handleSelectListForViewing = async (list) => {
    setSelectedListFilter(String(list.id));
    setActiveTab('all');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/contact-lists/${list.id}`);
      const data = await res.json();
      if (data.contacts) {
        setContacts(data.contacts);
        setActiveListDetail(data.list);
      }
    } catch (err) {
      console.error('Error fetching list contacts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClearListFilter = () => {
    setSelectedListFilter('');
    setActiveListDetail(null);
    fetchContacts();
  };

  const handleFileUpload = async (e, directListId = null) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    const targetId = directListId || uploadTargetListId;
    const formData = new FormData();
    formData.append('file', file);
    if (targetId) {
      formData.append('list_id', targetId);
    }

    try {
      const endpoint = targetId 
        ? `${API_BASE}/api/contact-lists/${targetId}/upload-csv`
        : `${API_BASE}/api/contacts/upload-csv`;

      const res = await fetch(endpoint, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        const targetList = contactLists.find(l => String(l.id) === String(targetId));
        const successMsg = targetList 
          ? `CSV Ingested! Added ${data.imported} contacts directly into "${targetList.name}".`
          : `CSV Ingested! Imported ${data.imported} contacts. Skipped ${data.skipped}.`;
        showToast('success', successMsg);
        if (selectedListFilter && targetId && String(selectedListFilter) === String(targetId)) {
          handleSelectListForViewing(targetList);
        } else {
          fetchContacts();
        }
        fetchContactLists();
      } else {
        showToast('error', 'CSV Upload error: ' + (data.detail || 'Upload failed'));
      }
    } catch (err) {
      console.error('Error uploading CSV:', err);
      showToast('error', 'Error uploading CSV list.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddManual = async (e) => {
    e.preventDefault();
    if (!email) return;

    setIsAdding(true);
    try {
      const res = await fetch(`${API_BASE}/api/contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          company_name: company.trim(),
          title: title.trim(),
          phone: phone.trim(),
          stage: stage.trim(),
          linkedin_url: linkedinUrl.trim()
        })
      });
      const data = await res.json();
      if (res.ok) {
        setEmail('');
        setFirstName('');
        setLastName('');
        setCompany('');
        setTitle('');
        setPhone('');
        setStage('');
        setLinkedinUrl('');
        setShowMoreFields(false);
        showToast(
          'success', 
          `Lead added successfully! Domain MX status: ${data.mx_valid ? 'Active ✓' : 'Invalid/Unverified ⚠'}`
        );
        fetchContacts();
      } else {
        showToast('error', data.detail || 'Failed to add contact.');
      }
    } catch (err) {
      console.error('Error adding contact:', err);
      showToast('error', 'Network error adding contact.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleOpenEdit = (c) => {
    setEditingContact(c);
    setEditFirstName(c.first_name || '');
    setEditLastName(c.last_name || '');
    setEditCompany(c.company_name || '');
    setEditTitle(c.title || '');
    setEditPhone(c.phone || '');
    setEditStage(c.stage || '');
    setEditLinkedinUrl(c.linkedin_url || '');
  };

  const handleUpdateContact = async (e) => {
    e.preventDefault();
    if (!editingContact) return;

    setIsSavingEdit(true);
    try {
      const res = await fetch(`${API_BASE}/api/contacts/${editingContact.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: editFirstName.trim(),
          last_name: editLastName.trim(),
          company_name: editCompany.trim(),
          title: editTitle.trim(),
          phone: editPhone.trim(),
          stage: editStage.trim(),
          linkedin_url: editLinkedinUrl.trim()
        })
      });
      const data = await res.json();
      if (res.ok) {
        showToast('success', `Lead details updated successfully.`);
        setContacts(prev => prev.map(item => item.id === editingContact.id ? {
          ...item,
          first_name: editFirstName.trim(),
          last_name: editLastName.trim(),
          company_name: editCompany.trim(),
          title: editTitle.trim(),
          phone: editPhone.trim(),
          stage: editStage.trim(),
          linkedin_url: editLinkedinUrl.trim()
        } : item));
        setEditingContact(null);
      } else {
        showToast('error', data.detail || 'Failed to update contact.');
      }
    } catch (err) {
      console.error('Error updating contact:', err);
      showToast('error', 'Network error updating contact.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleExportCsv = () => {
    const token = localStorage.getItem('coldmail_auth_token');
    const exportUrl = `${API_BASE}/api/contacts/export-csv`;
    
    // Trigger download
    fetch(exportUrl, {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    })
    .then(res => res.blob())
    .then(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `coldmail_contacts_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('success', 'CSV export downloaded successfully!');
    })
    .catch(err => {
      console.error('Error exporting contacts:', err);
      showToast('error', 'Failed to export contacts CSV.');
    });
  };

  const handleDeleteSingle = async () => {
    if (!contactToDelete) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`${API_BASE}/api/contacts/${contactToDelete.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok) {
        setContacts(prev => prev.filter(c => c.id !== contactToDelete.id));
        setSelectedIds(prev => prev.filter(id => id !== contactToDelete.id));
        showToast('success', `Deleted lead ${contactToDelete.email}`);
        setContactToDelete(null);
      } else {
        showToast('error', data.detail || 'Failed to delete contact.');
      }
    } catch (err) {
      console.error('Error deleting contact:', err);
      showToast('error', 'Network error deleting contact.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`${API_BASE}/api/contacts/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contact_ids: selectedIds })
      });
      const data = await res.json();
      if (res.ok) {
        const deletedSet = new Set(selectedIds);
        setContacts(prev => prev.filter(c => !deletedSet.has(c.id)));
        showToast('success', `Successfully deleted ${data.deleted_count || selectedIds.length} contact(s).`);
        setSelectedIds([]);
        setShowBulkDeleteModal(false);
      } else {
        showToast('error', data.detail || 'Failed to delete contacts.');
      }
    } catch (err) {
      console.error('Error bulk deleting contacts:', err);
      showToast('error', 'Network error while deleting contacts.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Search & Status Filtering
  const filteredContacts = contacts.filter(c => {
    const q = search.toLowerCase().trim();
    const fullName = `${c.first_name || ''} ${c.last_name || ''}`.toLowerCase();
    const matchesSearch = !q || (
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.first_name && c.first_name.toLowerCase().includes(q)) ||
      (c.last_name && c.last_name.toLowerCase().includes(q)) ||
      fullName.includes(q) ||
      (c.company_name && c.company_name.toLowerCase().includes(q)) ||
      (c.title && c.title.toLowerCase().includes(q)) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.stage && c.stage.toLowerCase().includes(q))
    );

    let matchesStatus = true;
    if (statusFilter === 'mx_valid') matchesStatus = c.mx_valid === 1;
    else if (statusFilter === 'mx_invalid') matchesStatus = c.mx_valid === 0;
    else if (statusFilter === 'ready') matchesStatus = c.mx_valid === 1 && !c.is_unsubscribed;
    else if (statusFilter === 'unsubscribed') matchesStatus = Boolean(c.is_unsubscribed);

    return matchesSearch && matchesStatus;
  });

  // Reset pagination on filter or search change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredContacts.length / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedContacts = filteredContacts.slice(
    (validCurrentPage - 1) * pageSize,
    validCurrentPage * pageSize
  );

  // Bulk selection helpers
  const allFilteredSelected = filteredContacts.length > 0 && filteredContacts.every(c => selectedIds.includes(c.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredIdsSet = new Set(filteredContacts.map(c => c.id));
      setSelectedIds(prev => prev.filter(id => !filteredIdsSet.has(id)));
    } else {
      const newSelected = Array.from(new Set([...selectedIds, ...filteredContacts.map(c => c.id)]));
      setSelectedIds(newSelected);
    }
  };

  const handleToggleSelectContact = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  return (
    <div>
      <div className="top-header">
        <div className="page-title">
          <h1>Contacts & Recipient Directory</h1>
          <p>Organize contacts, segment into targeted lists, and manage cold email audiences</p>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className={`alert-toast ${toast.type === 'success' ? 'alert-toast-success' : 'alert-toast-error'}`}>
          {toast.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
          <div style={{ flex: 1, fontWeight: 500 }}>{toast.message}</div>
          <button 
            onClick={() => setToast(null)} 
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Directory & Lists Mode Switcher */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => { setActiveTab('all'); if (selectedListFilter) handleClearListFilter(); }}
          style={{
            background: activeTab === 'all' && !selectedListFilter ? 'rgba(139, 154, 110, 0.22)' : 'rgba(255,255,255,0.03)',
            border: activeTab === 'all' && !selectedListFilter ? '1px solid #8B9A6E' : '1px solid var(--border-color)',
            color: activeTab === 'all' && !selectedListFilter ? '#8B9A6E' : 'var(--text-muted)',
            padding: '8px 18px',
            borderRadius: '8px',
            fontWeight: 600,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.15s ease'
          }}
        >
          <Users size={16} /> All Contacts ({contacts.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lists')}
          style={{
            background: activeTab === 'lists' ? 'rgba(139, 154, 110, 0.22)' : 'rgba(255,255,255,0.03)',
            border: activeTab === 'lists' ? '1px solid #8B9A6E' : '1px solid var(--border-color)',
            color: activeTab === 'lists' ? '#8B9A6E' : 'var(--text-muted)',
            padding: '8px 18px',
            borderRadius: '8px',
            fontWeight: 600,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.15s ease'
          }}
        >
          <Layers size={16} /> Contact Lists / Audiences ({contactLists.length})
        </button>

        <div style={{ marginLeft: 'auto' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => setShowCreateListModal(true)}
          >
            <FolderPlus size={15} /> + New Contact List
          </button>
        </div>
      </div>

      {/* Active List Filter Banner */}
      {selectedListFilter && (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          background: 'rgba(139, 154, 110, 0.12)', 
          border: '1px solid #8B9A6E', 
          borderRadius: '8px', 
          padding: '12px 18px', 
          marginBottom: '20px' 
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Bookmark size={20} style={{ color: '#8B9A6E' }} />
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#8B9A6E' }}>
                Filtered by List: {activeListDetail?.name || 'Selected List'}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Showing {contacts.length} recipients in this targeted segment
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClearListFilter}
            className="btn btn-secondary"
            style={{ padding: '6px 14px', fontSize: '0.8rem' }}
          >
            Clear Filter (Show All Contacts)
          </button>
        </div>
      )}

      {/* Contact Lists Grid (When 'lists' tab is active) */}
      {activeTab === 'lists' && (
        <div style={{ marginBottom: '24px' }}>
          {contactLists.length === 0 ? (
            <div className="glass-card" style={{ textAlign: 'center', padding: '48px 20px' }}>
              <Layers size={44} style={{ color: '#8B9A6E', margin: '0 auto 12px' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '6px' }}>No Contact Lists Yet</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '18px', maxWidth: '480px', margin: '0 auto 18px' }}>
                Group your recipients into specific lists (e.g., "HR Leaders", "Tech Founders") to launch tailored sequence campaigns in one click.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowCreateListModal(true)}
              >
                <FolderPlus size={16} /> Create Your First Contact List
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
              {contactLists.map(list => (
                <div key={list.id} className="glass-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                      <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>{list.name}</h4>
                      <span style={{ 
                        background: 'rgba(139, 154, 110, 0.25)', 
                        color: '#8B9A6E', 
                        fontWeight: 700, 
                        fontSize: '0.78rem', 
                        padding: '3px 10px', 
                        borderRadius: '12px' 
                      }}>
                        {list.contact_count || 0} Contacts
                      </span>
                    </div>
                    {list.description ? (
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px', lineHeight: '1.4' }}>
                        {list.description}
                      </p>
                    ) : (
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontStyle: 'italic', marginBottom: '12px' }}>
                        No description provided
                      </p>
                    )}
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginBottom: '16px' }}>
                      Created: {list.created_at ? new Date(list.created_at).toLocaleDateString() : 'Recent'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '14px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '6px 14px', fontSize: '0.82rem', flex: 1 }}
                      onClick={() => handleSelectListForViewing(list)}
                    >
                      <Users size={14} /> View Leads
                    </button>

                    <label className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.82rem', cursor: 'pointer', margin: 0 }} title="Upload CSV directly to this list">
                      <input 
                        type="file" 
                        accept=".csv" 
                        onChange={(e) => handleFileUpload(e, list.id)} 
                        style={{ display: 'none' }} 
                        disabled={uploading}
                      />
                      <UploadCloud size={14} /> Ingest CSV
                    </label>

                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: '#FC8181', cursor: 'pointer', padding: '6px 8px' }}
                      onClick={() => handleDeleteList(list.id, list.name)}
                      title="Delete List"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Top Grid: CSV Import & Add Single Lead */}
      <div className="contacts-top-grid">
        {/* CSV Dropzone */}
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Import CSV List</h3>
            {contactLists.length > 0 && (
              <span style={{ fontSize: '0.72rem', color: '#8B9A6E', fontWeight: 600 }}>
                {contactLists.length} Lists Available
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
            Supports CSV files with columns: First Name, Last Name, Email, Company, Title, Phone, Stage, LinkedIn.
          </p>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
              Import Destination List:
            </label>
            <select 
              className="form-select"
              value={uploadTargetListId}
              onChange={e => setUploadTargetListId(e.target.value)}
              style={{ fontSize: '0.82rem', padding: '6px 12px' }}
            >
              <option value="">All Contacts (General Directory)</option>
              {contactLists.map(l => (
                <option key={l.id} value={l.id}>List: {l.name} ({l.contact_count || 0} leads)</option>
              ))}
            </select>
          </div>

          <label className="dropzone">
            <input type="file" accept=".csv" onChange={handleFileUpload} style={{ display: 'none' }} disabled={uploading} />
            {uploading ? (
              <Loader2 size={36} className="spin" style={{ color: '#8B9A6E', marginBottom: '8px' }} />
            ) : (
              <UploadCloud size={36} style={{ color: '#8B9A6E', marginBottom: '8px' }} />
            )}
            <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
              {uploading ? 'Processing CSV & MX DNS Records...' : 'Click or Drag CSV File Here'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '4px' }}>
              Auto-verifies DNS MX records to prevent high bounce rates.
            </div>
          </label>
        </div>

        {/* Quick Add Single Contact */}
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Add Single Lead</h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>* Email required</span>
          </div>

          <form onSubmit={handleAddManual} className="contacts-form-grid">
            <div>
              <input 
                type="email" 
                placeholder="Email Address *" 
                className="form-input" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                required 
              />
            </div>
            <div>
              <input 
                type="text" 
                placeholder="Company Name" 
                className="form-input" 
                value={company} 
                onChange={e => setCompany(e.target.value)} 
              />
            </div>
            <div>
              <input 
                type="text" 
                placeholder="First Name" 
                className="form-input" 
                value={firstName} 
                onChange={e => setFirstName(e.target.value)} 
              />
            </div>
            <div>
              <input 
                type="text" 
                placeholder="Last Name" 
                className="form-input" 
                value={lastName} 
                onChange={e => setLastName(e.target.value)} 
              />
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <input 
                type="text" 
                placeholder="Job Title (e.g. VP of Sales, Founder)" 
                className="form-input" 
                value={title} 
                onChange={e => setTitle(e.target.value)} 
              />
            </div>

            {/* Expandable Extra Details */}
            {showMoreFields && (
              <>
                <div>
                  <input 
                    type="text" 
                    placeholder="Phone Number" 
                    className="form-input" 
                    value={phone} 
                    onChange={e => setPhone(e.target.value)} 
                  />
                </div>
                <div>
                  <input 
                    type="text" 
                    placeholder="Stage (e.g. Prospect, Cold)" 
                    className="form-input" 
                    value={stage} 
                    onChange={e => setStage(e.target.value)} 
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <input 
                    type="url" 
                    placeholder="LinkedIn Profile URL" 
                    className="form-input" 
                    value={linkedinUrl} 
                    onChange={e => setLinkedinUrl(e.target.value)} 
                  />
                </div>
              </>
            )}

            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap', gap: '8px' }}>
              <button 
                type="button" 
                onClick={() => setShowMoreFields(prev => !prev)}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: '#8B9A6E', 
                  fontSize: '0.8rem', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '4px',
                  fontWeight: 600 
                }}
              >
                {showMoreFields ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {showMoreFields ? 'Fewer Fields' : '+ Additional Fields (Phone, Stage, LinkedIn)'}
              </button>

              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={isAdding}
                style={{ minWidth: '140px' }}
              >
                {isAdding ? (
                  <>
                    <Loader2 size={16} className="spin" /> Adding...
                  </>
                ) : (
                  <>
                    <Plus size={16} /> Add Lead
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Contacts Table & Toolbar */}
      <div className="glass-card">
        {/* Search, Filter, Export, and Stats Header */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
              Contact Directory
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Showing {filteredContacts.length} of {contacts.length} total contacts
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', width: '100%', maxWidth: '640px' }}>
            {/* Export CSV Button */}
            <button 
              type="button" 
              className="btn btn-secondary" 
              style={{ padding: '8px 14px', fontSize: '0.85rem' }}
              onClick={handleExportCsv}
              title="Export contacts to CSV"
            >
              <FileText size={15} /> Export CSV
            </button>

            {/* Status Filter Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Filter size={16} style={{ color: '#64748b' }} />
              <select 
                className="form-select" 
                style={{ width: 'auto', padding: '8px 14px', fontSize: '0.85rem' }}
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="ready">Ready to Send</option>
                <option value="mx_valid">MX Active Only</option>
                <option value="mx_invalid">Invalid MX Only</option>
                <option value="unsubscribed">Unsubscribed</option>
              </select>
            </div>

            {/* List Filter Dropdown */}
            {contactLists.length > 0 && (     
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={16} style={{ color: '#8B9A6E' }} />
                <select 
                  className="form-select" 
                  style={{ width: 'auto', padding: '8px 14px', fontSize: '0.85rem', borderColor: selectedListFilter ? '#8B9A6E' : undefined }}
                  value={selectedListFilter}
                  onChange={e => {
                    const val = e.target.value;
                    if (!val) {
                      handleClearListFilter();
                    } else {
                      const found = contactLists.find(l => String(l.id) === val);
                      if (found) handleSelectListForViewing(found);
                    }     
                  }}
                >
                  <option value="">All Contact Lists</option>
                  {contactLists.map(l => (
                    <option key={l.id} value={l.id}>{l.name} ({l.contact_count || 0})</option>
                  ))}
                </select>
              </div>
            )}

            {/* Search Input */}
            <div style={{ position: 'relative', flex: '1 1 220px', minWidth: '160px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input 
                type="text" 
                placeholder="Search leads, name, company..." 
                className="form-input" 
                style={{ paddingLeft: '36px', paddingRight: search ? '36px' : '12px', height: '40px', fontSize: '0.85rem' }}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    display: 'flex'
                  }}
                  title="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bulk Actions Floating Toolbar */}
        {selectedIds.length > 0 && (
          <div className="bulk-actions-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#8B9A6E' }}>
                {selectedIds.length} contact{selectedIds.length > 1 ? 's' : ''} selected
              </span>
              <button 
                onClick={() => setSelectedIds([])}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  textDecoration: 'underline'
                }}
              >
                Clear selection
              </button>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <button 
                type="button"
                className="btn btn-secondary"
                style={{ padding: '8px 16px', fontSize: '0.85rem', borderColor: '#8B9A6E', color: '#8B9A6E' }}
                onClick={() => setShowAddToListModal(true)}
              >
                <FolderPlus size={15} /> Add to List ({selectedIds.length})
              </button>

              <button 
                className="btn btn-danger"
                style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                onClick={() => setShowBulkDeleteModal(true)}
              >
                <Trash2 size={15} /> Delete Selected ({selectedIds.length})
              </button>
            </div>
          </div>
        )}

        {/* Contacts Table View */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '40px 0', justifyContent: 'center', color: '#94a3b8' }}>
            <Loader2 size={24} className="spin" /> Loading contact database...
          </div>
        ) : filteredContacts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 16px', color: '#94a3b8' }}>
            <div style={{ fontSize: '1rem', fontWeight: 600, color: '#e2e8f0', marginBottom: '6px' }}>
              {contacts.length === 0 ? 'No contacts yet' : 'No matching contacts found'}
            </div>
            <p style={{ fontSize: '0.85rem', marginBottom: '16px' }}>
              {contacts.length === 0 
                ? 'Upload a CSV list or add your first lead using the form above.' 
                : 'Try adjusting your search terms or status filters to find what you are looking for.'}
            </p>
            {(search || statusFilter !== 'all') && (
              <button 
                className="btn btn-secondary" 
                onClick={() => { setSearch(''); setStatusFilter('all'); }}
                style={{ fontSize: '0.85rem' }}
              >
                Reset Filters & Search
              </button>
            )}
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ width: '44px', textAlign: 'center' }}>
                    <input 
                      type="checkbox" 
                      className="custom-checkbox" 
                      checked={allFilteredSelected}
                      onChange={handleToggleSelectAll}
                      title={allFilteredSelected ? 'Deselect all' : 'Select all'}
                    />
                  </th>
                  <th>Lead / Contact</th>
                  <th>Email</th>
                  <th>Company & Title</th>
                  <th>Extra Info</th>
                  <th>MX DNS</th>
                  <th>Status</th>
                  <th style={{ width: '100px', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedContacts.map((c) => {
                  const fullName = `${c.first_name || ''} ${c.last_name || ''}`.trim();
                  const isSelected = selectedIds.includes(c.id);

                  return (
                    <tr key={c.id} style={{ background: isSelected ? 'rgba(56, 189, 248, 0.05)' : undefined }}>
                      <td style={{ textAlign: 'center' }}>
                        <input 
                          type="checkbox" 
                          className="custom-checkbox" 
                          checked={isSelected}
                          onChange={() => handleToggleSelectContact(c.id)}
                        />
                      </td>
                      <td style={{ fontWeight: 600, maxWidth: '200px' }} title={fullName}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ 
                            width: '28px', 
                            height: '28px', 
                            borderRadius: '50%', 
                            background: 'rgba(139, 154, 110, 0.15)', 
                            color: '#8B9A6E',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            flexShrink: 0
                          }}>
                            {(c.first_name?.[0] || c.email[0]).toUpperCase()}
                          </div>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {fullName || <span style={{ color: '#64748b', fontWeight: 400 }}>Unnamed Lead</span>}
                          </span>
                        </div>
                      </td>
                      <td style={{ maxWidth: '220px' }} title={c.email}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: '0.85rem' }}>
                          {c.email}
                        </div>
                      </td>
                      <td style={{ maxWidth: '200px' }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }} title={c.company_name || '-'}>
                          {c.company_name || <span style={{ color: '#64748b' }}>-</span>}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.title}>
                          {c.title}
                        </div>
                      </td>
                      <td style={{ maxWidth: '160px', fontSize: '0.8rem' }}>
                        {c.stage && (
                          <div style={{ color: '#8B9A6E', marginBottom: '2px' }}>
                            🏷 {c.stage}
                          </div>
                        )}
                        {c.phone && (
                          <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>
                            📞 {c.phone}
                          </div>
                        )}
                        {c.linkedin_url && (
                          <a 
                            href={c.linkedin_url} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            style={{ color: '#60a5fa', fontSize: '0.75rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                          >
                            <LinkIcon size={12} /> Profile
                          </a>
                        )}
                        {!c.stage && !c.phone && !c.linkedin_url && (
                          <span style={{ color: '#64748b' }}>-</span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${c.mx_valid ? 'badge-green' : 'badge-rose'}`}>
                          {c.mx_valid ? 'MX Active' : 'Invalid MX'}
                        </span>
                      </td>
                      <td>
                        {c.is_unsubscribed ? (
                          <span className="badge badge-amber">Unsubscribed</span>
                        ) : (
                          <span className="badge badge-blue">Ready</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn-icon"
                            title="Edit lead details"
                            onClick={() => handleOpenEdit(c)}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-danger"
                            title="Delete contact"
                            onClick={() => setContactToDelete(c)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {filteredContacts.length > 0 && (
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            padding: '16px 4px 0 4px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            marginTop: '12px'
          }}>
            <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Showing {filteredContacts.length === 0 ? 0 : (validCurrentPage - 1) * pageSize + 1} to {Math.min(validCurrentPage * pageSize, filteredContacts.length)} of {filteredContacts.length.toLocaleString()} contacts
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: '#94a3b8' }}>
                <span>Rows per page:</span>
                <select
                  className="form-select"
                  style={{ padding: '4px 8px', fontSize: '0.8rem', width: 'auto' }}
                  value={pageSize}
                  onChange={e => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                >
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={250}>250</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  className="btn-icon"
                  disabled={validCurrentPage <= 1}
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  style={{ opacity: validCurrentPage <= 1 ? 0.4 : 1, cursor: validCurrentPage <= 1 ? 'not-allowed' : 'pointer' }}
                  title="Previous Page"
                >
                  <ChevronLeft size={16} />
                </button>

                <span style={{ fontSize: '0.85rem', color: '#cbd5e1', padding: '0 4px' }}>
                  Page {validCurrentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  className="btn-icon"
                  disabled={validCurrentPage >= totalPages}
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  style={{ opacity: validCurrentPage >= totalPages ? 0.4 : 1, cursor: validCurrentPage >= totalPages ? 'not-allowed' : 'pointer' }}
                  title="Next Page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Contact Modal */}
      {editingContact && (
        <div className="modal-backdrop" onClick={() => !isSavingEdit && setEditingContact(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Edit Contact Details</h3>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{editingContact.email}</p>
              </div>
              <button 
                onClick={() => setEditingContact(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateContact} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>First Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editFirstName} 
                  onChange={e => setEditFirstName(e.target.value)} 
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Last Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editLastName} 
                  onChange={e => setEditLastName(e.target.value)} 
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Company Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editCompany} 
                  onChange={e => setEditCompany(e.target.value)} 
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Job Title</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editTitle} 
                  onChange={e => setEditTitle(e.target.value)} 
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Phone</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editPhone} 
                  onChange={e => setEditPhone(e.target.value)} 
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Stage</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. Prospect, Contacted"
                  value={editStage} 
                  onChange={e => setEditStage(e.target.value)} 
                />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>LinkedIn Profile URL</label>
                <input 
                  type="url" 
                  className="form-input" 
                  placeholder="https://linkedin.com/in/..."
                  value={editLinkedinUrl} 
                  onChange={e => setEditLinkedinUrl(e.target.value)} 
                />
              </div>

              <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setEditingContact(null)}
                  disabled={isSavingEdit}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  disabled={isSavingEdit}
                >
                  {isSavingEdit ? <Loader2 size={16} className="spin" /> : <Edit3 size={16} />}
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Single Contact Delete */}
      {contactToDelete && (
        <div className="modal-backdrop" onClick={() => !isDeleting && setContactToDelete(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                borderRadius: '50%', 
                background: 'rgba(231, 106, 116, 0.18)', 
                color: '#FC8181',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Trash2 size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Delete Contact</h3>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>This action cannot be undone.</p>
              </div>
            </div>

            <p style={{ fontSize: '0.9rem', color: '#cbd5e1', lineHeight: '1.5', marginBottom: '20px' }}>
              Are you sure you want to permanently delete lead <strong style={{ color: '#fff' }}>{contactToDelete.email}</strong>?
              This will also safely remove any associated queued emails for this contact.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setContactToDelete(null)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button 
                type="button" 
                className="btn btn-danger" 
                onClick={handleDeleteSingle}
                disabled={isDeleting}
              >
                {isDeleting ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}
                {isDeleting ? 'Deleting...' : 'Delete Lead'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Bulk Delete */}
      {showBulkDeleteModal && (
        <div className="modal-backdrop" onClick={() => !isDeleting && setShowBulkDeleteModal(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                borderRadius: '50%', 
                background: 'rgba(231, 106, 116, 0.18)', 
                color: '#FC8181',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <AlertCircle size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Delete {selectedIds.length} Selected Leads</h3>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Bulk contact removal</p>
              </div>
            </div>

            <p style={{ fontSize: '0.9rem', color: '#cbd5e1', lineHeight: '1.5', marginBottom: '20px' }}>
              Are you sure you want to delete <strong style={{ color: '#FC8181' }}>{selectedIds.length} contacts</strong>? 
              They will be permanently removed from your directory and all pending campaign queues.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setShowBulkDeleteModal(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button 
                type="button" 
                className="btn btn-danger" 
                onClick={handleBulkDelete}
                disabled={isDeleting}
              >
                {isDeleting ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}
                {isDeleting ? 'Deleting Selected...' : `Yes, Delete (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Contact List */}
      {showCreateListModal && (
        <div className="modal-backdrop" onClick={() => !isCreatingList && setShowCreateListModal(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ 
                  width: '36px', 
                  height: '36px', 
                  borderRadius: '8px', 
                  background: 'rgba(139, 154, 110, 0.2)', 
                  color: '#8B9A6E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <FolderPlus size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>New Contact List</h3>
                  <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Create a targeted audience segment</p>
                </div>
              </div>
              <button 
                onClick={() => setShowCreateListModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateList} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label className="form-label" style={{ fontSize: '0.78rem' }}>List Name *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. HR Leaders Q1, Tech Founders 500" 
                  value={newListName}
                  onChange={e => setNewListName(e.target.value)}
                  required 
                  autoFocus
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.78rem' }}>Description (Optional)</label>
                <textarea 
                  className="form-textarea" 
                  placeholder="e.g. Verified directors of HR from Apollo CSV export" 
                  rows={3}
                  value={newListDesc}
                  onChange={e => setNewListDesc(e.target.value)}
                  style={{ minHeight: '80px', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setShowCreateListModal(false)}
                  disabled={isCreatingList}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  disabled={isCreatingList || !newListName.trim()}
                >
                  {isCreatingList ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
                  {isCreatingList ? 'Creating...' : 'Create List'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Selected Contacts to List */}
      {showAddToListModal && (
        <div className="modal-backdrop" onClick={() => !isAddingToList && setShowAddToListModal(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ 
                  width: '36px', 
                  height: '36px', 
                  borderRadius: '8px', 
                  background: 'rgba(139, 154, 110, 0.2)', 
                  color: '#8B9A6E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Layers size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Add to Contact List</h3>
                  <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Assign {selectedIds.length} lead(s) to an audience</p>
                </div>
              </div>
              <button 
                onClick={() => setShowAddToListModal(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {contactLists.length === 0 ? (
              <div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                  You don't have any contact lists created yet. Create one now to assign these leads!
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => { setShowAddToListModal(false); setShowCreateListModal(true); }}
                >
                  <FolderPlus size={16} /> + Create New Contact List
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem' }}>Choose Destination List *</label>
                  <select
                    className="form-select"
                    value={targetListForBulkAdd}
                    onChange={e => setTargetListForBulkAdd(e.target.value)}
                    style={{ fontSize: '0.88rem', padding: '10px 14px' }}
                  >
                    <option value="">-- Select Contact List --</option>
                    {contactLists.map(l => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.contact_count || 0} contacts currently)
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    onClick={() => setShowAddToListModal(false)}
                    disabled={isAddingToList}
                  >
                    Cancel
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    disabled={isAddingToList || !targetListForBulkAdd}
                    onClick={handleAddSelectedToList}
                  >
                    {isAddingToList ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
                    {isAddingToList ? 'Adding...' : `Add ${selectedIds.length} Lead(s)`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
