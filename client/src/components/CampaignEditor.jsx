import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  ShieldAlert, Paperclip, Send, Clock, Tag, FileText, CheckCircle, AlertTriangle, 
  Bold, Italic, Underline, Link as LinkIcon, List, Heading, Eye, Edit3, Save, 
  Sparkles, Shuffle, Plus, Trash2, Loader2, X, ChevronRight, Layers, MessageSquare,
  Search, Users, Sliders, CheckSquare, Square, Info, ArrowRight, Zap, Mail
} from 'lucide-react';

export default function CampaignEditor({ setActiveTab, editingCampaignId, setEditingCampaignId }) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  const [name, setName] = useState('Outreach Sequence #' + Math.floor(Math.random() * 1000));
  
  // Multi-Step Sequences state
  const [activeStep, setActiveStep] = useState(1);
  const [steps, setSteps] = useState([
    {
      step_number: 1,
      delay_days: 0,
      subject: 'Quick question regarding {{Company Name}}',
      body_html: 'Hi {{First Name}},\n\nI hope you are having a great week.\n\nI noticed your role as {{Title}} at {{Company Name}} and wanted to reach out regarding our platform.\n\nWould you have 5 minutes for a quick chat next week?\n\nBest regards,\nColdMail Team'
    }
  ]);

  const currentStep = steps.find(s => s.step_number === activeStep) || steps[0];
  const subject = currentStep.subject;
  const bodyHtml = currentStep.body_html;

  const updateCurrentStep = (fields) => {
    setSteps(prev => prev.map(s => s.step_number === activeStep ? { ...s, ...fields } : s));
  };

  const [contacts, setContacts] = useState([]);
  const [selectedContactIds, setSelectedContactIds] = useState([]);
  const [contactSearch, setContactSearch] = useState('');

  // Contact Lists / Audience Segments targeting
  const [contactLists, setContactLists] = useState([]);
  const [selectedListIds, setSelectedListIds] = useState([]);
  const [audienceMode, setAudienceMode] = useState('lists'); // 'lists' | 'contacts'
  
  // Anti-spam jitter & settings
  const [minDelay, setMinDelay] = useState(30);
  const [maxDelay, setMaxDelay] = useState(90);
  const [scheduledAt, setScheduledAt] = useState('');
  
  // PDF Attachment
  const [attachment, setAttachment] = useState(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  // Live Spam Check Results
  const [spamData, setSpamData] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Editor View Mode & Link Modal
  const [editorTab, setEditorTab] = useState('editor'); // 'editor' | 'preview'
  const [rightPanelTab, setRightPanelTab] = useState('ai'); // 'ai' | 'spam' | 'audience'
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');

  // AI Assistant State
  const [aiTone, setAiTone] = useState('direct'); // 'casual' | 'direct' | 'roi' | 'short'
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState(null);

  // Focus & Cursor References for Pointer-accurate tag/spintax/format insertions
  const bodyTextareaRef = useRef(null);
  const subjectInputRef = useRef(null);
  const [lastFocusTarget, setLastFocusTarget] = useState('body'); // 'body' | 'subject'
  const [aiSubjects, setAiSubjects] = useState([]);

  // Spintax Preview Modal
  const [spintaxSamples, setSpintaxSamples] = useState(null);
  const [testingSpintax, setTestingSpintax] = useState(false);

  // Filtered contacts calculation
  const filteredContacts = useMemo(() => {
    if (!contactSearch.trim()) return contacts;
    const q = contactSearch.toLowerCase();
    return contacts.filter(c => 
      (c.first_name && c.first_name.toLowerCase().includes(q)) ||
      (c.last_name && c.last_name.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.company_name && c.company_name.toLowerCase().includes(q))
    );
  }, [contacts, contactSearch]);

  // Total recipient count depending on audienceMode
  const totalRecipientCount = useMemo(() => {
    if (audienceMode === 'lists') {
      if (selectedListIds.length === 0) return 0;
      return contactLists
        .filter(l => selectedListIds.includes(l.id))
        .reduce((sum, l) => sum + (l.contact_count || 0), 0);
    }
    return selectedContactIds.length;
  }, [audienceMode, selectedListIds, selectedContactIds, contactLists]);

  // Word count and readability stats
  const contentStats = useMemo(() => {
    const text = bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = text ? text.split(' ').length : 0;
    const readingTimeSec = Math.ceil((words / 200) * 60);
    const spintaxCount = (bodyHtml.match(/\{[^{}]*\|[^{}]*\}/g) || []).length;
    return { words, readingTimeSec, spintaxCount };
  }, [bodyHtml]);

  const [existingCampaignStatus, setExistingCampaignStatus] = useState(null);

  const resetToNewCampaign = (loadedContacts = contacts, loadedLists = contactLists) => {
    setName('Outreach Sequence #' + Math.floor(Math.random() * 1000));
    setExistingCampaignStatus(null);
    const defaultStep1 = {
      step_number: 1,
      delay_days: 0,
      subject: 'Quick question regarding {{Company Name}}',
      body_html: 'Hi {{First Name}},\n\nI hope you are having a great week.\n\nI noticed your role as {{Title}} at {{Company Name}} and wanted to reach out regarding our platform.\n\nWould you have 5 minutes for a quick chat next week?\n\nBest regards,\nColdMail Team'
    };
    setSteps([defaultStep1]);
    setActiveStep(1);
    setMinDelay(30);
    setMaxDelay(90);
    setScheduledAt('');
    setAttachment(null);
    if (loadedLists && loadedLists.length > 0) {
      setAudienceMode('lists');
      setSelectedListIds(loadedLists.map(l => l.id));
    } else {
      setAudienceMode('contacts');
      const validIds = (loadedContacts || []).filter(c => c.mx_valid === 1 && c.is_unsubscribed === 0).map(c => c.id);
      setSelectedContactIds(validIds);
    }
    runSpamCheck(defaultStep1.subject, defaultStep1.body_html);
  };

  useEffect(() => {
    let isCancelled = false;
    const initialize = async () => {
      let fetchedContacts = [];
      let fetchedLists = [];
      try {
        const [cRes, lRes] = await Promise.all([
          fetch(`${API_BASE}/api/contacts`),
          fetch(`${API_BASE}/api/contact-lists`)
        ]);
        fetchedContacts = await cRes.json();
        fetchedLists = await lRes.json();
        if (!isCancelled) {
          if (Array.isArray(fetchedContacts)) setContacts(fetchedContacts);
          if (Array.isArray(fetchedLists)) setContactLists(fetchedLists);
        }
      } catch (e) {
        console.error('Error fetching initial audience data:', e);
      }

      if (!isCancelled) {
        if (editingCampaignId) {
          await fetchEditingCampaign(editingCampaignId);
        } else {
          resetToNewCampaign(fetchedContacts, fetchedLists);
        }
      }
    };

    initialize();
    return () => { isCancelled = true; };
  }, [editingCampaignId]);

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

  const fetchContacts = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/contacts`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setContacts(data);
      }
    } catch (err) {
      console.error('Error fetching contacts:', err);
    }
  };

  const fetchEditingCampaign = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/api/campaigns/${id}`);
      const data = await res.json();
      if (data && data.campaign) {
        setExistingCampaignStatus(data.campaign.status || 'draft');
        setName(data.campaign.name || '');
        setMinDelay(data.campaign.min_delay_sec ?? 30);
        setMaxDelay(data.campaign.max_delay_sec ?? 90);

        // Schedule Time (formatted for <input type="datetime-local">)
        if (data.campaign.scheduled_at) {
          try {
            const dt = new Date(data.campaign.scheduled_at);
            if (!isNaN(dt.getTime())) {
              const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16);
              setScheduledAt(localIso);
            } else {
              setScheduledAt('');
            }
          } catch (e) {
            setScheduledAt('');
          }
        } else {
          setScheduledAt('');
        }

        // Attachment
        if (data.campaign.attachment_filename) {
          setAttachment({
            filename: data.campaign.attachment_filename,
            path: data.campaign.attachment_path,
            size_kb: 'Attached'
          });
        } else {
          setAttachment(null);
        }

        // Step 1
        const step1 = {
          step_number: 1,
          delay_days: 0,
          subject: data.campaign.subject || '',
          body_html: (data.campaign.body_html || '').replace(/<br\s*\/?>/gi, '\n')
        };

        // Follow-up Sequence Steps
        let followUpList = [];
        let rawSteps = data.steps;
        if (!rawSteps || rawSteps.length === 0) {
          try {
            const stepsRes = await fetch(`${API_BASE}/api/campaigns/${id}/steps`);
            const sData = await stepsRes.json();
            rawSteps = Array.isArray(sData) ? sData : (sData?.steps || []);
          } catch (e) {
            rawSteps = [];
          }
        }

        if (Array.isArray(rawSteps) && rawSteps.length > 0) {
          followUpList = rawSteps
            .filter(s => s.step_number > 1)
            .map(s => ({
              id: s.id,
              step_number: s.step_number,
              delay_days: s.delay_days ?? 3,
              subject: s.subject || '',
              body_html: (s.body_html || '').replace(/<br\s*\/?>/gi, '\n')
            }));
        }

        const assembledSteps = [step1, ...followUpList];
        setSteps(assembledSteps);
        setActiveStep(1);
        runSpamCheck(step1.subject, step1.body_html);

        // Retain and restore Audience (Contacts / Lists)
        const contactIdsFromCamp = Array.isArray(data.contacts)
          ? data.contacts.map(c => c.id || c.contact_id).filter(Boolean)
          : [];
        setSelectedContactIds(contactIdsFromCamp);

        let parsedListIds = [];
        if (Array.isArray(data.campaign.target_list_ids)) {
          parsedListIds = data.campaign.target_list_ids;
        } else if (typeof data.campaign.target_list_ids === 'string' && data.campaign.target_list_ids.trim()) {
          try {
            parsedListIds = JSON.parse(data.campaign.target_list_ids);
          } catch (e) {
            parsedListIds = [];
          }
        }

        if (parsedListIds.length > 0) {
          setSelectedListIds(parsedListIds);
          setAudienceMode('lists');
        } else if (contactIdsFromCamp.length > 0) {
          setSelectedListIds([]);
          setAudienceMode('contacts');
        } else {
          setSelectedListIds([]);
          setAudienceMode('contacts');
        }
      }
    } catch (err) {
      console.error('Error loading campaign to edit:', err);
    }
  };

  const runSpamCheck = async (sub, body) => {
    try {
      const res = await fetch(`${API_BASE}/api/spam-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: sub || '', body_html: body || '' })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object') {
          const score = typeof data.score === 'number' ? data.score : (typeof data.spam_score === 'number' ? data.spam_score : 0);
          const status = data.status || (score < 2.5 ? 'safe' : score < 5.5 ? 'moderate' : 'high');
          setSpamData({
            score,
            status,
            triggers: Array.isArray(data.triggers) ? data.triggers : (Array.isArray(data.triggers_found) ? data.triggers_found : []),
            recommendations: Array.isArray(data.recommendations) ? data.recommendations : []
          });
        }
      }
    } catch (err) {
      console.error('Spam check error:', err);
    }
  };

  const handleSubjectChange = (e) => {
    const val = e.target.value;
    updateCurrentStep({ subject: val });
    runSpamCheck(val, bodyHtml);
  };

  const handleBodyChange = (e) => {
    const val = e.target.value;
    updateCurrentStep({ body_html: val });
    runSpamCheck(subject, val);
  };

  const insertAtCursor = (textToInsert, isSurrounding = false, endTag = '') => {
    const isSubject = lastFocusTarget === 'subject';
    const targetEl = isSubject ? subjectInputRef.current : bodyTextareaRef.current;
    const currentVal = isSubject ? subject : bodyHtml;

    if (targetEl) {
      const start = targetEl.selectionStart !== undefined ? targetEl.selectionStart : currentVal.length;
      const end = targetEl.selectionEnd !== undefined ? targetEl.selectionEnd : currentVal.length;
      
      let newVal = '';
      let newCursorPos = start;

      if (isSurrounding) {
        const selectedText = currentVal.substring(start, end) || 'text';
        const wrapped = `${textToInsert}${selectedText}${endTag}`;
        newVal = currentVal.substring(0, start) + wrapped + currentVal.substring(end);
        newCursorPos = start + wrapped.length;
      } else {
        newVal = currentVal.substring(0, start) + textToInsert + currentVal.substring(end);
        newCursorPos = start + textToInsert.length;
      }

      if (isSubject) {
        updateCurrentStep({ subject: newVal });
        runSpamCheck(newVal, bodyHtml);
      } else {
        updateCurrentStep({ body_html: newVal });
        runSpamCheck(subject, newVal);
      }

      // Restore cursor position immediately after React re-renders
      setTimeout(() => {
        if (targetEl) {
          targetEl.focus();
          targetEl.setSelectionRange(newCursorPos, newCursorPos);
        }
      }, 0);
    } else {
      // Fallback
      if (isSubject) {
        const newVal = subject + textToInsert;
        updateCurrentStep({ subject: newVal });
        runSpamCheck(newVal, bodyHtml);
      } else {
        const newVal = bodyHtml + textToInsert;
        updateCurrentStep({ body_html: newVal });
        runSpamCheck(subject, newVal);
      }
    }
  };

  const insertTag = (tag) => {
    insertAtCursor(`{{${tag}}}`);
  };

  const insertSpintax = (spintaxStr) => {
    insertAtCursor(spintaxStr);
  };

  const wrapSelectionFormat = (startTag, endTag) => {
    insertAtCursor(startTag, true, endTag);
  };

  const handleAddHyperlink = () => {
    if (!linkUrl) return;
    const anchor = `<a href="${linkUrl}" style="color: #8B9A6E; text-decoration: underline;">${linkText || linkUrl}</a>`;
    insertAtCursor(anchor);
    setShowLinkModal(false);
    setLinkUrl('https://');
    setLinkText('');
  };

  // AI Assistant Handlers
  const handleAiImproveCopy = async () => {
    setAiLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/ai/improve-copy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, body: bodyHtml, tone: aiTone })
      });
      const resData = await res.json();
      if (resData.data) {
        setAiSuggestions(resData.data);
      }
    } catch (err) {
      console.error('AI improve copy error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiSuggestion = () => {
    if (!aiSuggestions) return;
    updateCurrentStep({
      subject: aiSuggestions.subject,
      body_html: aiSuggestions.body
    });
    runSpamCheck(aiSuggestions.subject, aiSuggestions.body);
    setAiSuggestions(null);
  };

  const handleAiSubjectLines = async () => {
    setAiLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/ai/subject-lines`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: bodyHtml, company_name: '' })
      });
      const data = await res.json();
      if (data.subjects) {
        setAiSubjects(data.subjects);
      }
    } catch (err) {
      console.error('AI subjects error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddSequenceStep = async (stepType = 'bump') => {
    const nextStepNum = steps.length + 1;
    const defaultDelay = nextStepNum === 2 ? 3 : 7;
    
    setAiLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/ai/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step_type: stepType, subject: steps[0].subject })
      });
      const data = await res.json();
      const newStep = {
        step_number: nextStepNum,
        delay_days: defaultDelay,
        subject: data.subject || (stepType === 'bump' ? `Re: ${steps[0].subject}` : `Closing file: ${steps[0].subject}`),
        body_html: data.body || (stepType === 'bump' 
          ? 'Hi {{First Name}},\n\nWanted to make sure this didn\'t get buried. Would you have 5 minutes to connect this week?\n\nBest,\nColdMail Team'
          : 'Hi {{First Name}},\n\nI haven\'t heard back so I assume the timing isn\'t right. I will pause outreach for now. Let me know if things change!\n\nBest,\nColdMail Team')
      };
      setSteps(prev => [...prev, newStep]);
      setActiveStep(nextStepNum);
    } catch (err) {
      console.error('Error generating follow-up step:', err);
      const fallbackStep = {
        step_number: nextStepNum,
        delay_days: defaultDelay,
        subject: stepType === 'bump' ? `Re: ${steps[0].subject}` : `Closing file: ${steps[0].subject}`,
        body_html: 'Hi {{First Name}},\n\nQuick follow up on my previous note. Let me know if you are open to exploring this.\n\nBest,\nColdMail Team'
      };
      setSteps(prev => [...prev, fallbackStep]);
      setActiveStep(nextStepNum);
    } finally {
      setAiLoading(false);
    }
  };

  const handleRemoveStep = (stepNumber) => {
    if (steps.length <= 1) return;
    const remaining = steps.filter(s => s.step_number !== stepNumber);
    // Re-index
    const reindexed = remaining.map((s, idx) => ({ ...s, step_number: idx + 1 }));
    setSteps(reindexed);
    if (activeStep >= stepNumber) {
      setActiveStep(Math.max(1, activeStep - 1));
    }
  };

  const handleTestSpintax = async () => {
    setTestingSpintax(true);
    try {
      const res = await fetch(`${API_BASE}/api/spintax/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: bodyHtml, count: 3 })
      });
      const data = await res.json();
      if (data.variations) {
        setSpintaxSamples(data.variations);
      }
    } catch (err) {
      console.error('Spintax preview error:', err);
    } finally {
      setTestingSpintax(false);
    }
  };

  const handlePdfUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('Only PDF files are supported.');
      return;
    }

    setUploadingPdf(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`${API_BASE}/api/attachments/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setAttachment(data);
      } else {
        alert(data.detail || 'Attachment failed');
      }
    } catch (err) {
      console.error('PDF Upload error:', err);
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSubmit = async (e, isDraft = false, launchNow = false) => {
    if (e && e.preventDefault) e.preventDefault();
    if (audienceMode === 'lists') {
      if (selectedListIds.length === 0) {
        alert('Please select at least 1 contact list to target.');
        return;
      }
    } else {
      if (selectedContactIds.length === 0) {
        alert('Please select at least 1 contact recipient.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        name,
        subject: steps[0].subject,
        body_html: steps[0].body_html.replace(/\n/g, '<br/>'),
        contact_ids: audienceMode === 'contacts' ? selectedContactIds : [],
        list_ids: audienceMode === 'lists' ? selectedListIds : [],
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        min_delay_sec: Number(minDelay),
        max_delay_sec: Number(maxDelay),
        batch_size: 50,
        daily_limit: 200,
        track_opens: true,
        attachment_filename: attachment ? attachment.filename : null,
        attachment_path: attachment ? attachment.path : null,
        status: isDraft ? 'draft' : (launchNow ? 'sending' : (scheduledAt ? 'scheduled' : (editingCampaignId ? undefined : 'draft'))),
        steps: steps.map(s => ({
          step_number: s.step_number,
          delay_days: Number(s.delay_days) || 0,
          subject: s.subject,
          body_html: s.body_html.replace(/\n/g, '<br/>')
        }))
      };

      const endpoint = editingCampaignId 
        ? `${API_BASE}/api/campaigns/${editingCampaignId}`
        : `${API_BASE}/api/campaigns`;
      const method = editingCampaignId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok) {
        const campId = editingCampaignId || data.id;
        
        // Save follow-up sequence steps concurrently with Promise.all
        if (steps.length > 1) {
          const stepPromises = [];
          for (let i = 1; i < steps.length; i++) {
            const step = steps[i];
            stepPromises.push(
              fetch(`${API_BASE}/api/campaigns/${campId}/steps`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  step_number: step.step_number,
                  delay_days: Number(step.delay_days) || 3,
                  subject: step.subject,
                  body_html: step.body_html.replace(/\n/g, '<br/>')
                })
              })
            );
          }
          await Promise.all(stepPromises);
        }

        // Trigger start if user launched immediately
        if (!isDraft && !scheduledAt && (!editingCampaignId || launchNow || existingCampaignStatus === 'draft')) {
          await fetch(`${API_BASE}/api/campaigns/${campId}/start`, { method: 'POST' });
        }

        if (setEditingCampaignId) setEditingCampaignId(null);
        setActiveTab('campaigns');
      } else {
        alert('Error saving campaign: ' + (data.detail || JSON.stringify(data)));
      }
    } catch (err) {
      console.error('Submit campaign error:', err);
      alert('Failed to communicate with server while saving campaign.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedContactIds(contacts.map(c => c.id));
    } else {
      setSelectedContactIds([]);
    }
  };

  const toggleSelectFiltered = () => {
    const filteredIds = filteredContacts.map(c => c.id);
    const allFilteredSelected = filteredIds.every(id => selectedContactIds.includes(id));
    if (allFilteredSelected) {
      setSelectedContactIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      setSelectedContactIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleSelectContact = (id) => {
    if (selectedContactIds.includes(id)) {
      setSelectedContactIds(selectedContactIds.filter(i => i !== id));
    } else {
      setSelectedContactIds([...selectedContactIds, id]);
    }
  };

  const getRenderedPreview = () => {
    let rendered = bodyHtml
      .replace(/\{\{\s*First Name\s*\}\}/gi, 'Alex')
      .replace(/\{\{\s*Last Name\s*\}\}/gi, 'Smith')
      .replace(/\{\{\s*Company Name\s*\}\}/gi, 'Acme Inc')
      .replace(/\{\{\s*Title\s*\}\}/gi, 'VP of Operations')
      .replace(/\{([^{}|]+)\|([^{}|]+)\}/gi, '$1') // Simple preview of spintax
      .replace(/\n/g, '<br/>');

    const optOutFooter = `
      <br/><br/>
      <div style="margin-top: 24px; padding-top: 12px; border-top: 1px solid #334155; font-size: 11px; color: #94a3b8; font-family: sans-serif;">
        You are receiving this email as part of our direct business outreach. 
        If you prefer not to receive future communications, you may <a href="#" style="color: #8B9A6E; text-decoration: underline;">unsubscribe here</a>.
      </div>
    `;

    return rendered + optOutFooter;
  };

  const spamStatusBadgeClass = (spamData?.status || 'safe') === 'safe' 
    ? 'badge-green' 
    : (spamData?.status === 'moderate' ? 'badge-amber' : 'badge-rose');

  const spamStatusText = String(spamData?.status || 'SAFE').toUpperCase();

  return (
    <div style={{ paddingBottom: '90px' }}>
      {/* Top Header */}
      <div className="top-header" style={{ marginBottom: '20px' }}>
        <div className="page-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1>{editingCampaignId ? 'Edit Campaign Sequence' : 'Campaign & Drip Sequence Studio'}</h1>
            <span className={`badge ${spamStatusBadgeClass}`} style={{ fontSize: '0.75rem', textTransform: 'uppercase' }}>
              <ShieldAlert size={12} style={{ marginRight: '4px' }} />
              Deliverability: {spamStatusText}
            </span>
          </div>
          <p>Compose high-converting cold emails with AI optimization, spintax variations, and automated follow-ups.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {editingCampaignId && (
            <button 
              type="button" 
              onClick={() => { if (setEditingCampaignId) setEditingCampaignId(null); setActiveTab('campaigns'); }} 
              className="btn btn-secondary"
            >
              Cancel Edit
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={(e) => handleSubmit(e, true)}
            disabled={submitting}
            title="Save changes as a draft without sending"
            style={{ padding: '8px 16px', fontSize: '0.875rem' }}
          >
            <FileText size={15} /> Save as Draft
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={(e) => handleSubmit(e, false, editingCampaignId && existingCampaignStatus === 'draft')}
            disabled={submitting}
            style={{ padding: '8px 18px', fontSize: '0.875rem' }}
          >
            {submitting ? (
              <><Loader2 size={16} className="spin" /> Saving...</>
            ) : editingCampaignId ? (
              existingCampaignStatus === 'draft' ? (
                <><Send size={16} /> Launch Sequence ({totalRecipientCount})</>
              ) : (
                <><Save size={16} /> Save Changes</>
              )
            ) : scheduledAt ? (
              <><Clock size={16} /> Schedule Launch</>
            ) : (
              <><Send size={16} /> Launch Campaign ({totalRecipientCount})</>
            )}
          </button>
        </div>
      </div>

      {/* Sequence Steps Timeline Bar */}
      <div className="sequence-timeline-card" style={{
        background: '#FFFFFF',
        border: '1px solid rgba(139, 154, 110, 0.22)',
        borderRadius: 'var(--radius-xl)',
        padding: '16px 22px',
        marginBottom: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)', fontSize: '0.8rem', fontWeight: 700, marginRight: '8px' }}>
            <Layers size={16} style={{ color: 'var(--palette-sage)' }} />
            <span>Outreach Sequence:</span>
          </div>

          {steps.map((s, idx) => (
            <React.Fragment key={s.step_number}>
              {idx > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', color: 'var(--text-dim)' }}>
                  <ArrowRight size={14} />
                </div>
              )}
              <div 
                onClick={() => setActiveStep(s.step_number)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  background: activeStep === s.step_number ? 'rgba(139, 154, 110, 0.16)' : '#FDFBF8',
                  border: activeStep === s.step_number ? '1.5px solid var(--palette-sage)' : '1px solid rgba(139, 154, 110, 0.2)',
                  color: activeStep === s.step_number ? 'var(--palette-sage-dark)' : 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  transition: 'all 0.15s ease'
                }}
              >
                <span>{s.step_number === 1 ? 'Step 1: Initial Email' : `Step ${s.step_number} (+${s.delay_days}d)`}</span>
                {steps.length > 1 && s.step_number !== 1 && (
                  <button 
                    type="button" 
                    onClick={(e) => { e.stopPropagation(); handleRemoveStep(s.step_number); }}
                    style={{ background: 'none', border: 'none', color: '#D15A5A', cursor: 'pointer', display: 'flex', padding: 0 }}
                    title="Remove step"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </React.Fragment>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleAddSequenceStep('bump')}
            disabled={aiLoading}
            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
            title="Add Day 3 Follow-Up Bump"
          >
            <Plus size={13} /> Add Follow-up Bump
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleAddSequenceStep('breakup')}
            disabled={aiLoading}
            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
            title="Add Day 7 Breakup Email"
          >
            <Plus size={13} /> Add Breakup Step
          </button>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="campaign-editor-layout">
        
        {/* Left Column: Editor Canvas & Settings */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Main Campaign Composer Glass Card */}
          <div className="glass-card" style={{ padding: '24px' }}>
            
            {/* Campaign Name Row */}
            <div style={{ display: 'grid', gridTemplateColumns: activeStep > 1 ? 'repeat(auto-fit, minmax(180px, 1fr))' : '1fr', gap: '16px', marginBottom: '18px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Campaign Title</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  placeholder="e.g. Q3 Enterprise Outreach"
                  required 
                />
              </div>

              {activeStep > 1 && (
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Wait Days</label>
                  <input 
                    type="number" 
                    min={1} 
                    max={30} 
                    className="form-input" 
                    value={currentStep.delay_days} 
                    onChange={e => updateCurrentStep({ delay_days: Number(e.target.value) })} 
                  />
                </div>
              )}
            </div>

            {/* Subject Line Input with AI Ideas pill */}
            <div className="form-group" style={{ marginBottom: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="form-label" style={{ margin: 0, fontSize: '0.8rem' }}>Subject Line</label>
                <button 
                  type="button" 
                  onClick={handleAiSubjectLines}
                  disabled={aiLoading}
                  style={{ background: 'none', border: 'none', color: '#8B9A6E', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <Sparkles size={13} /> {aiLoading ? 'Generating...' : 'Suggest 4 Subject Ideas'}
                </button>
              </div>
              <input 
                ref={subjectInputRef}
                type="text" 
                className="form-input" 
                value={subject} 
                onChange={handleSubjectChange} 
                onFocus={() => setLastFocusTarget('subject')}
                placeholder="e.g. Quick question regarding {{Company Name}}"
                required 
              />
              
              {/* AI Subject Suggestions Pills */}
              {aiSubjects.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px', padding: '12px', background: 'rgba(198, 137, 198, 0.1)', borderRadius: '8px', border: '1px solid rgba(147, 125, 194, 0.3)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#8B9A6E', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={13} /> Click to apply AI Subject Line:
                  </div>
                  {aiSubjects.map((sub, i) => (
                    <div 
                      key={i} 
                      onClick={() => { updateCurrentStep({ subject: sub }); runSpamCheck(sub, bodyHtml); setAiSubjects([]); }}
                      style={{ fontSize: '0.8rem', cursor: 'pointer', padding: '6px 10px', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', color: '#242921', transition: 'background 0.15s' }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(198, 137, 198, 0.25)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                    >
                      • {sub}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Editor vs Live Preview Tab Bar & Spintax Tester */}
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button 
                    type="button" 
                    onClick={() => setEditorTab('editor')} 
                    className={`btn ${editorTab === 'editor' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '5px 12px', fontSize: '0.78rem' }}
                  >
                    <Edit3 size={13} /> HTML Editor
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setEditorTab('preview')} 
                    className={`btn ${editorTab === 'preview' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '5px 12px', fontSize: '0.78rem' }}
                  >
                    <Eye size={13} /> Live Preview
                  </button>
                </div>
                
                <button
                  type="button"
                  onClick={handleTestSpintax}
                  disabled={testingSpintax}
                  className="btn btn-secondary"
                  style={{ padding: '5px 12px', fontSize: '0.75rem', borderColor: 'rgba(139, 154, 110, 0.35)', color: '#8B9A6E' }}
                  title="Test Spintax random output variations"
                >
                  <Shuffle size={13} /> {testingSpintax ? 'Simulating...' : 'Test Spintax (3 Variations)'}
                </button>
              </div>

              {editorTab === 'editor' ? (
                <>
                  {/* Rich Text & Formatting Toolbar */}
                  <div style={{ 
                    display: 'flex', 
                    gap: '4px', 
                    flexWrap: 'wrap', 
                    alignItems: 'center',
                    background: '#FDFBF8', 
                    padding: '8px 12px', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: 'var(--radius-md) var(--radius-md) 0 0'
                  }}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => wrapSelectionFormat('<b>', '</b>')} title="Bold" style={{ background: 'none', border: 'none', color: '#242921', cursor: 'pointer', padding: '5px 6px', borderRadius: '4px' }}>
                      <Bold size={15} />
                    </button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => wrapSelectionFormat('<i>', '</i>')} title="Italic" style={{ background: 'none', border: 'none', color: '#242921', cursor: 'pointer', padding: '5px 6px', borderRadius: '4px' }}>
                      <Italic size={15} />
                    </button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => wrapSelectionFormat('<u>', '</u>')} title="Underline" style={{ background: 'none', border: 'none', color: '#242921', cursor: 'pointer', padding: '5px 6px', borderRadius: '4px' }}>
                      <Underline size={15} />
                    </button>
                    <button type="button" onClick={() => setShowLinkModal(true)} title="Insert Hyperlink" style={{ background: 'none', border: 'none', color: '#8B9A6E', cursor: 'pointer', padding: '5px 6px', borderRadius: '4px' }}>
                      <LinkIcon size={15} />
                    </button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => wrapSelectionFormat('<h3>', '</h3>')} title="Heading" style={{ background: 'none', border: 'none', color: '#242921', cursor: 'pointer', padding: '5px 6px', borderRadius: '4px' }}>
                      <Heading size={15} />
                    </button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => wrapSelectionFormat('<ul><li>', '</li></ul>')} title="Bullet List" style={{ background: 'none', border: 'none', color: '#242921', cursor: 'pointer', padding: '5px 6px', borderRadius: '4px' }}>
                      <List size={15} />
                    </button>

                    <div style={{ width: '1px', height: '18px', background: 'rgba(139, 154, 110, 0.25)', margin: '0 6px' }} />

                    {/* Dynamic Tag Pills */}
                    <span style={{ fontSize: '0.74rem', color: '#5C6555', fontWeight: 600, marginRight: '2px' }}>Tags:</span>
                    {['First Name', 'Company Name', 'Title', 'Stage'].map(tag => (
                      <button 
                        key={tag} 
                        type="button" 
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => insertTag(tag)}
                        style={{ 
                          background: 'rgba(139, 154, 110, 0.15)', 
                          border: '1px solid rgba(139, 154, 110, 0.35)', 
                          color: '#5C6B46', 
                          borderRadius: '6px', 
                          padding: '3px 9px', 
                          fontSize: '0.73rem', 
                          cursor: 'pointer',
                          fontWeight: 600,
                          transition: 'all 0.15s ease'
                        }}
                      >
                        + {`{{${tag}}}`}
                      </button>
                    ))}
                  </div>

                  {/* Spintax Quick Chips Sub-bar */}
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '6px', 
                    background: '#F7F2EB', 
                    padding: '6px 12px', 
                    borderLeft: '1px solid var(--border-color)', 
                    borderRight: '1px solid var(--border-color)',
                    fontSize: '0.72rem',
                    color: '#5C6555',
                    flexWrap: 'wrap'
                  }}>
                    <span style={{ color: '#5C6555', fontWeight: 600 }}>Spintax Presets:</span>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertSpintax('{Hi|Hello|Hey}')} style={{ background: '#FFFFFF', border: '1px solid rgba(139, 154, 110, 0.25)', color: '#5C6B46', borderRadius: '4px', padding: '2px 7px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 500 }}>
                      {`{Hi|Hello|Hey}`}
                    </button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertSpintax('{Quick question|Touching base}')} style={{ background: '#FFFFFF', border: '1px solid rgba(139, 154, 110, 0.25)', color: '#5C6B46', borderRadius: '4px', padding: '2px 7px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 500 }}>
                      {`{Quick question|Touching base}`}
                    </button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertSpintax('{Open to a chat?|Would you have 5 mins?}')} style={{ background: '#FFFFFF', border: '1px solid rgba(139, 154, 110, 0.25)', color: '#5C6B46', borderRadius: '4px', padding: '2px 7px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 500 }}>
                      {`{Open to chat?|5 mins?}`}
                    </button>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertSpintax('{Best regards|Cheers|Best}')} style={{ background: '#FFFFFF', border: '1px solid rgba(139, 154, 110, 0.25)', color: '#5C6B46', borderRadius: '4px', padding: '2px 7px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 500 }}>
                      {`{Best regards|Cheers}`}
                    </button>
                  </div>

                  <textarea 
                    ref={bodyTextareaRef}
                    className="form-textarea" 
                    value={bodyHtml} 
                    onChange={handleBodyChange} 
                    onFocus={() => setLastFocusTarget('body')}
                    style={{ borderRadius: '0 0 var(--radius-md) var(--radius-md)', borderTop: 'none', minHeight: '240px', lineHeight: '1.6' }}
                    placeholder="Write your email pitch here..."
                    required 
                  />

                  {/* Micro-metrics Bar below Editor */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '0.75rem', color: '#7E97A6' }}>
                    <div style={{ display: 'flex', gap: '14px' }}>
                      <span>Word Count: <b style={{ color: contentStats.words > 125 ? '#F6AD55' : '#8B9A6E' }}>{contentStats.words} words</b> {contentStats.words <= 90 ? '(Ideal Cold Email Length)' : '(Consider shortening)'}</span>
                      <span>Est. Read Time: <b>~{contentStats.readingTimeSec}s</b></span>
                      <span>Spintax Blocks: <b>{contentStats.spintaxCount}</b></span>
                    </div>
                    <span>Variables: First Name, Company, Title</span>
                  </div>
                </>
              ) : (
                /* Live Preview Box */
                <div style={{ 
                  background: '#060B12', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: 'var(--radius-md)', 
                  padding: '20px', 
                  minHeight: '260px',
                  fontFamily: 'sans-serif',
                  fontSize: '0.9rem',
                  lineHeight: '1.6',
                  color: '#242921'
                }}>
                  <div style={{ borderBottom: '1px solid #334155', paddingBottom: '12px', marginBottom: '16px', color: '#B8CBD0', fontSize: '0.82rem' }}>
                    <div style={{ marginBottom: '4px' }}><b>Subject:</b> {subject.replace(/\{\{\s*Company Name\s*\}\}/gi, 'Acme Inc')}</div>
                    <div><b>To:</b> Alex Smith &lt;alex.smith@acme.com&gt;</div>
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: getRenderedPreview() }} />
                </div>
              )}
            </div>

            {/* AI Suggestion Comparison Card */}
            {aiSuggestions && (
              <div style={{ 
                background: 'rgba(30, 41, 59, 0.95)', 
                border: '1px solid var(--accent-cyan)', 
                borderRadius: 'var(--radius-md)', 
                padding: '16px', 
                marginBottom: '18px',
                animation: 'slideDown 0.2s ease-out'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#8B9A6E', fontWeight: 700, fontSize: '0.9rem' }}>
                    <Sparkles size={16} /> AI Rewritten Pitch ({aiTone.toUpperCase()} Tone)
                  </div>
                  <button type="button" onClick={() => setAiSuggestions(null)} style={{ background: 'none', border: 'none', color: '#B8CBD0', cursor: 'pointer' }}>
                    <X size={16} />
                  </button>
                </div>
                <div style={{ fontSize: '0.8rem', color: '#B8CBD0', marginBottom: '8px' }}>
                  <b>Subject:</b> {aiSuggestions.subject}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#e2e8f0', whiteSpace: 'pre-wrap', maxHeight: '160px', overflowY: 'auto', background: 'rgba(15, 23, 42, 0.6)', padding: '12px', borderRadius: '6px', marginBottom: '12px', lineHeight: '1.5' }}>
                  {aiSuggestions.body}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', color: '#4EBA9B', fontWeight: 500 }}>✓ {aiSuggestions.tips}</span>
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                    onClick={handleApplyAiSuggestion}
                  >
                    Apply to Campaign
                  </button>
                </div>
              </div>
            )}

            {/* Hyperlink Insertion Modal */}
            {showLinkModal && (
              <div style={{ 
                background: 'rgba(15,23,42,0.98)', 
                border: '1px solid var(--border-color-glow)', 
                borderRadius: 'var(--radius-md)', 
                padding: '16px', 
                marginBottom: '18px' 
              }}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '12px', color: '#8B9A6E' }}>
                  🔗 Insert Hyperlink into Cold Mail
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Destination URL *</label>
                    <input 
                      type="url" 
                      className="form-input" 
                      placeholder="https://yourwebsite.com/demo" 
                      value={linkUrl} 
                      onChange={e => setLinkUrl(e.target.value)} 
                      required 
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Display Text (Optional)</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="Click here for demo" 
                      value={linkText} 
                      onChange={e => setLinkText(e.target.value)} 
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowLinkModal(false)} className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '0.8rem' }}>
                    Cancel
                  </button>
                  <button type="button" onClick={handleAddHyperlink} className="btn btn-primary" style={{ padding: '5px 14px', fontSize: '0.8rem' }}>
                    Insert Link
                  </button>
                </div>
              </div>
            )}

            {/* PDF Attachment Zone */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Attached Proposal / Deck (Optional)</label>
              {attachment ? (
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  background: 'rgba(255,255,255,0.05)', 
                  padding: '10px 16px', 
                  borderRadius: 'var(--radius-md)' 
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <FileText size={20} style={{ color: '#8B9A6E' }} />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{attachment.filename}</span>
                    <span style={{ fontSize: '0.75rem', color: '#B8CBD0' }}>({attachment.size_kb} KB)</span>
                  </div>
                  <button type="button" onClick={() => setAttachment(null)} style={{ background: 'none', border: 'none', color: '#FC8181', cursor: 'pointer', fontSize: '0.8rem' }}>
                    Remove
                  </button>
                </div>
              ) : (
                <label className="dropzone" style={{ padding: '16px', cursor: 'pointer' }}>
                  <input type="file" accept=".pdf" onChange={handlePdfUpload} style={{ display: 'none' }} />
                  <Paperclip size={20} style={{ color: '#8B9A6E', marginBottom: '4px' }} />
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                    {uploadingPdf ? 'Uploading PDF...' : 'Click to Attach PDF Pitch Deck'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#7E97A6' }}>
                    Safe native attachment, deliverability verified
                  </div>
                </label>
              )}
            </div>
          </div>

          {/* Delivery & Schedule Settings Card */}
          <div className="glass-card" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sliders size={16} style={{ color: '#8B9A6E' }} /> Anti-Spam Sending Throttle & Scheduling
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Min Jitter Delay</label>
                <div style={{ position: 'relative' }}>
                  <input 
                    type="number" 
                    min={10} 
                    max={300} 
                    className="form-input" 
                    value={minDelay} 
                    onChange={(e) => setMinDelay(e.target.value)} 
                  />
                  <span style={{ position: 'absolute', right: '12px', top: '12px', fontSize: '0.75rem', color: '#7E97A6' }}>sec</span>
                </div>
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Max Jitter Delay</label>
                <div style={{ position: 'relative' }}>
                  <input 
                    type="number" 
                    min={15} 
                    max={600} 
                    className="form-input" 
                    value={maxDelay} 
                    onChange={(e) => setMaxDelay(e.target.value)} 
                  />
                  <span style={{ position: 'absolute', right: '12px', top: '12px', fontSize: '0.75rem', color: '#7E97A6' }}>sec</span>
                </div>
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Scheduled Launch</label>
                <input 
                  type="datetime-local" 
                  className="form-input" 
                  value={scheduledAt} 
                  onChange={(e) => setScheduledAt(e.target.value)} 
                  title="Leave blank to launch immediately"
                />
              </div>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#7E97A6', marginTop: '10px' }}>
              ℹ️ Sending delay is randomized between {minDelay}s and {maxDelay}s per contact to mimic human typing and avoid Google SMTP velocity tripwires.
            </div>
          </div>
        </div>

        {/* Right Column: Tabbed Intelligence Sidebar (AI Copilot, Spam Diagnostics, Audience) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Panel Selector Tabs */}
          <div style={{ 
            display: 'flex', 
            background: 'rgba(15, 23, 42, 0.8)', 
            padding: '4px', 
            borderRadius: 'var(--radius-md)', 
            border: '1px solid var(--border-color)' 
          }}>
            <button
              type="button"
              onClick={() => setRightPanelTab('ai')}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                background: rightPanelTab === 'ai' ? 'linear-gradient(135deg, rgba(147, 125, 194, 0.3), rgba(147, 125, 194, 0.3))' : 'transparent',
                color: rightPanelTab === 'ai' ? '#8B9A6E' : '#94a3b8',
                borderBottom: rightPanelTab === 'ai' ? '1px solid #8B9A6E' : 'none'
              }}
            >
              <Sparkles size={14} /> AI Copilot
            </button>

            <button
              type="button"
              onClick={() => setRightPanelTab('spam')}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                background: rightPanelTab === 'spam' ? 'linear-gradient(135deg, rgba(147, 125, 194, 0.3), rgba(147, 125, 194, 0.3))' : 'transparent',
                color: rightPanelTab === 'spam' ? '#8B9A6E' : '#94a3b8',
                borderBottom: rightPanelTab === 'spam' ? '1px solid #8B9A6E' : 'none'
              }}
            >
              <ShieldAlert size={14} /> Anti-Spam
              <span style={{ 
                fontSize: '0.68rem', 
                padding: '1px 6px', 
                borderRadius: '10px', 
                background: (spamData?.status || 'safe') === 'safe' ? '#4EBA9B' : '#FC8181',
                color: '#fff',
                marginLeft: '2px'
              }}>
                {spamData?.score ?? 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRightPanelTab('audience')}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                background: rightPanelTab === 'audience' ? 'linear-gradient(135deg, rgba(147, 125, 194, 0.3), rgba(147, 125, 194, 0.3))' : 'transparent',
                color: rightPanelTab === 'audience' ? '#8B9A6E' : '#94a3b8',
                borderBottom: rightPanelTab === 'audience' ? '1px solid #8B9A6E' : 'none'
              }}
            >
              <Users size={14} /> Audience
              <span style={{ 
                fontSize: '0.68rem', 
                padding: '1px 6px', 
                borderRadius: '10px', 
                background: 'rgba(198, 137, 198, 0.25)',
                color: '#8B9A6E'
              }}>
                {totalRecipientCount}
              </span>
            </button>
          </div>

          {/* TAB 1: AI COPILOT */}
          {rightPanelTab === 'ai' && (
            <div className="glass-card" style={{ border: '1px solid rgba(198, 137, 198, 0.35)', padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <div style={{ 
                  width: '32px', 
                  height: '32px', 
                  borderRadius: '8px', 
                  background: 'linear-gradient(135deg, rgba(198, 137, 198, 0.25), rgba(147, 125, 194, 0.25))', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  color: '#8B9A6E' 
                }}>
                  <Sparkles size={17} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Gemini AI Pitch Engine</h3>
                  <p style={{ fontSize: '0.75rem', color: '#B8CBD0' }}>Generate high-response copy tailored for cold outreach.</p>
                </div>
              </div>

              <div style={{ marginBottom: '14px', marginTop: '12px' }}>
                <label className="form-label" style={{ fontSize: '0.75rem' }}>Outreach Tone Strategy</label>
                <select 
                  className="form-select" 
                  value={aiTone} 
                  onChange={e => setAiTone(e.target.value)}
                  style={{ fontSize: '0.82rem', padding: '10px 14px' }}
                >
                  <option value="direct">Direct & Executive (Under 85 words)</option>
                  <option value="casual">Casual & Conversational (Low friction)</option>
                  <option value="roi">Value & ROI Focused (Numbers & metrics)</option>
                  <option value="short">Short & Punchy (Under 50 words)</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAiImproveCopy}
                  disabled={aiLoading}
                  style={{ fontSize: '0.82rem', width: '100%', padding: '10px' }}
                >
                  {aiLoading ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                  Rewrite Email Pitch ({aiTone.toUpperCase()})
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleAiSubjectLines}
                  disabled={aiLoading}
                  style={{ fontSize: '0.82rem', width: '100%', padding: '10px' }}
                >
                  <MessageSquare size={14} /> Generate 4 Subject Line Variations
                </button>
              </div>

              <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#8B9A6E', marginBottom: '4px' }}>
                  💡 Pro Copywriting Rules:
                </div>
                <ul style={{ fontSize: '0.72rem', color: '#B8CBD0', paddingLeft: '16px', lineHeight: '1.6' }}>
                  <li>Keep body under 100 words for optimal mobile engagement.</li>
                  <li>Use Spintax chips so no two recipients receive identical copy.</li>
                  <li>Personalize both Subject and Opening Line with dynamic variables.</li>
                </ul>
              </div>
            </div>
          )}

          {/* TAB 2: SPAM DIAGNOSTICS */}
          {rightPanelTab === 'spam' && (
            <div className="glass-card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldAlert size={16} style={{ color: '#8B9A6E' }} /> Deliverability Analysis
                </h3>
                <span className={`badge ${spamStatusBadgeClass}`} style={{ fontSize: '0.7rem' }}>
                  {spamStatusText}
                </span>
              </div>
              
              {spamData ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '12px', background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: '8px' }}>
                    <span style={{ fontSize: '2.4rem', fontWeight: 800, color: (spamData.status || 'safe') === 'safe' ? '#4EBA9B' : spamData.status === 'moderate' ? '#F6AD55' : '#FC8181' }}>
                      {spamData.score ?? 0}
                    </span>
                    <span style={{ fontSize: '0.82rem', color: '#B8CBD0' }}>/ 10 spam hazard score</span>
                  </div>

                  {(spamData.triggers || []).length > 0 ? (
                    <div style={{ marginBottom: '16px' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FC8181', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <AlertTriangle size={13} /> Flagged Keywords ({(spamData.triggers || []).length}):
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {(spamData.triggers || []).map((t, idx) => (
                          <span key={idx} style={{ background: 'rgba(244,63,94,0.15)', color: '#FC8181', padding: '3px 8px', borderRadius: '4px', fontSize: '0.72rem', border: '1px solid rgba(244,63,94,0.25)' }}>
                            "{t?.word || t}" {t?.count ? `(${t.count}x)` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.75rem', color: '#4EBA9B', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle size={14} /> Zero flagged spam trigger keywords detected.
                    </div>
                  )}

                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#8B9A6E', marginBottom: '6px' }}>
                      Deliverability Guidance:
                    </div>
                    <ul style={{ fontSize: '0.75rem', color: '#B8CBD0', paddingLeft: '16px', lineHeight: '1.6' }}>
                      {(spamData.recommendations || []).map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div style={{ color: '#B8CBD0', fontSize: '0.85rem' }}>Evaluating copy in real time...</div>
              )}
            </div>
          )}

          {/* TAB 3: AUDIENCE SELECTOR */}
          {rightPanelTab === 'audience' && (
            <div className="glass-card" style={{ padding: '20px', maxHeight: '540px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Users size={16} style={{ color: '#8B9A6E' }} /> Recipient Audience
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#8B9A6E', fontWeight: 600 }}>
                  {totalRecipientCount} Selected
                </span>
              </div>

              {/* Mode Switcher: Contact Lists vs Custom Contacts */}
              <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', borderRadius: '6px', padding: '3px', marginBottom: '12px' }}>
                <button
                  type="button"
                  onClick={() => setAudienceMode('lists')}
                  style={{
                    flex: 1,
                    padding: '6px',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: audienceMode === 'lists' ? '#8B9A6E' : 'transparent',
                    color: audienceMode === 'lists' ? '#fff' : '#94a3b8',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Layers size={13} style={{ display: 'inline', marginRight: '4px', verticalAlign: '-1px' }} />
                  Target Lists ({contactLists.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAudienceMode('contacts')}
                  style={{
                    flex: 1,
                    padding: '6px',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: audienceMode === 'contacts' ? '#8B9A6E' : 'transparent',
                    color: audienceMode === 'contacts' ? '#fff' : '#94a3b8',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Users size={13} style={{ display: 'inline', marginRight: '4px', verticalAlign: '-1px' }} />
                  Custom Leads ({contacts.length})
                </button>
              </div>

              {/* MODE A: TARGET BY CONTACT LISTS */}
              {audienceMode === 'lists' ? (
                <div style={{ overflowY: 'auto', flex: 1, paddingRight: '4px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {contactLists.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '28px 8px', color: '#7E97A6', fontSize: '0.8rem' }}>
                      <p style={{ marginBottom: '10px' }}>No contact lists created yet.</p>
                      <button 
                        type="button" 
                        onClick={() => setActiveTab('contacts')} 
                        style={{ background: 'none', border: 'none', color: '#8B9A6E', textDecoration: 'underline', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                      >
                        Create your first list in Contacts
                      </button>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                        <span style={{ fontSize: '0.74rem', color: '#B8CBD0', fontWeight: 600 }}>Select Lists for this Sequence:</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedListIds.length === contactLists.length) {
                              setSelectedListIds([]);
                            } else {
                              setSelectedListIds(contactLists.map(l => l.id));
                            }
                          }}
                          style={{ background: 'none', border: 'none', color: '#8B9A6E', fontSize: '0.72rem', cursor: 'pointer' }}
                        >
                          {selectedListIds.length === contactLists.length ? 'Deselect All' : 'Select All Lists'}
                        </button>
                      </div>

                      {contactLists.map(list => {
                        const isChecked = selectedListIds.includes(list.id);
                        return (
                          <label
                            key={list.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              padding: '10px 12px',
                              borderRadius: '6px',
                              border: isChecked ? '1px solid #8B9A6E' : '1px solid rgba(255,255,255,0.06)',
                              background: isChecked ? 'rgba(139, 154, 110, 0.12)' : 'rgba(255,255,255,0.02)',
                              cursor: 'pointer',
                              transition: 'all 0.12s ease'
                            }}
                          >
                            <input
                              type="checkbox"
                              className="custom-checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  setSelectedListIds(prev => prev.filter(id => id !== list.id));
                                } else {
                                  setSelectedListIds(prev => [...prev, list.id]);
                                }
                              }}
                            />
                            <div style={{ flex: 1, overflow: 'hidden' }}>
                              <div style={{ fontWeight: 600, fontSize: '0.84rem', color: '#242921' }}>{list.name}</div>
                              {list.description && (
                                <div style={{ fontSize: '0.72rem', color: '#B8CBD0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {list.description}
                                </div>
                              )}
                            </div>
                            <span style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              color: '#8B9A6E',
                              background: 'rgba(139, 154, 110, 0.18)',
                              padding: '2px 8px',
                              borderRadius: '10px'
                            }}>
                              {list.contact_count || 0} Leads
                            </span>
                          </label>
                        );
                      })}
                    </>
                  )}
                </div>
              ) : (
                /* MODE B: TARGET BY INDIVIDUAL CONTACTS */
                <>
                  {/* Search Bar for Audience */}
                  <div style={{ position: 'relative', marginBottom: '10px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#7E97A6' }} />
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="Search contacts by name, company, email..." 
                      value={contactSearch} 
                      onChange={e => setContactSearch(e.target.value)} 
                      style={{ padding: '7px 12px 7px 32px', fontSize: '0.8rem' }}
                    />
                  </div>

                  {/* Bulk Select Options */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', marginBottom: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', cursor: 'pointer', color: '#8B9A6E' }}>
                      <input 
                        type="checkbox" 
                        className="custom-checkbox"
                        onChange={toggleSelectAll} 
                        checked={selectedContactIds.length === contacts.length && contacts.length > 0} 
                      />
                      Select All ({contacts.length})
                    </label>

                    {contactSearch && (
                      <button 
                        type="button" 
                        onClick={toggleSelectFiltered}
                        style={{ background: 'none', border: 'none', color: '#8B9A6E', fontSize: '0.72rem', cursor: 'pointer' }}
                      >
                        Select Filtered ({filteredContacts.length})
                      </button>
                    )}
                  </div>

                  {/* Contact List */}
                  <div style={{ overflowY: 'auto', flex: 1, paddingRight: '4px' }}>
                    {filteredContacts.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '24px 0', color: '#7E97A6', fontSize: '0.8rem' }}>
                        No contacts matched your search
                      </div>
                    ) : (
                      filteredContacts.map((c) => (
                        <label 
                          key={c.id} 
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '8px', 
                            padding: '8px 6px', 
                            borderBottom: '1px solid rgba(255,255,255,0.04)', 
                            fontSize: '0.78rem', 
                            cursor: 'pointer',
                            borderRadius: '4px',
                            background: selectedContactIds.includes(c.id) ? 'rgba(198, 137, 198, 0.08)' : 'transparent',
                            transition: 'background 0.1s'
                          }}
                        >
                          <input 
                            type="checkbox" 
                            className="custom-checkbox"
                            checked={selectedContactIds.includes(c.id)} 
                            onChange={() => toggleSelectContact(c.id)} 
                          />
                          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                            <div style={{ fontWeight: 600, color: '#242921' }}>
                              {c.first_name ? `${c.first_name} ${c.last_name || ''}` : c.email}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: '#B8CBD0' }}>
                              {c.company_name ? `${c.company_name} • ` : ''}{c.email}
                            </div>
                          </div>
                          {c.mx_valid === 1 ? (
                            <span style={{ fontSize: '0.65rem', color: '#4EBA9B', background: 'rgba(16, 185, 129, 0.1)', padding: '1px 5px', borderRadius: '4px' }}>MX Valid</span>
                          ) : (
                            <span style={{ fontSize: '0.65rem', color: '#F6AD55', background: 'rgba(245, 158, 11, 0.1)', padding: '1px 5px', borderRadius: '4px' }}>Unchecked</span>
                          )}
                        </label>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Quick Summary Card */}
          <div className="glass-card" style={{ padding: '16px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#8B9A6E', marginBottom: '8px' }}>
              Sequence Summary:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.75rem' }}>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '8px', borderRadius: '6px' }}>
                <div style={{ color: '#7E97A6' }}>Steps</div>
                <div style={{ fontWeight: 700, color: '#242921', fontSize: '1rem' }}>{steps.length}</div>
              </div>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '8px', borderRadius: '6px' }}>
                <div style={{ color: '#7E97A6' }}>Recipients</div>
                <div style={{ fontWeight: 700, color: '#8B9A6E', fontSize: '1rem' }}>{totalRecipientCount}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: '260px',
        right: 0,
        background: 'rgba(15, 10, 24, 0.95)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid var(--border-color)',
        padding: '14px 40px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        zIndex: 40
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: '#B8CBD0' }}>Target Audience:</span>
            <span style={{ fontWeight: 700, color: '#8B9A6E' }}>{totalRecipientCount} Contacts</span>
          </div>
          <div style={{ width: '1px', height: '16px', background: 'rgba(255, 255, 255, 0.1)' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: '#B8CBD0' }}>Sequence Steps:</span>
            <span style={{ fontWeight: 700, color: '#242921' }}>{steps.length} Email(s)</span>
          </div>
          <div style={{ width: '1px', height: '16px', background: 'rgba(255, 255, 255, 0.1)' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ color: '#B8CBD0' }}>Spam Score:</span>
            <span style={{ fontWeight: 700, color: (spamData?.status || 'safe') === 'safe' ? '#4EBA9B' : '#FC8181' }}>
              {spamData?.score ?? 0}/10
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          {editingCampaignId && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => { if (setEditingCampaignId) setEditingCampaignId(null); setActiveTab('campaigns'); }}
            >
              Cancel
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={(e) => handleSubmit(e, true)}
            disabled={submitting}
            style={{ padding: '10px 18px', fontSize: '0.9rem' }}
          >
            <FileText size={16} /> Save as Draft
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={(e) => handleSubmit(e, false, editingCampaignId && existingCampaignStatus === 'draft')}
            disabled={submitting}
            style={{ padding: '10px 24px', fontSize: '0.95rem' }}
          >
            {submitting ? (
              <><Loader2 size={18} className="spin" /> Saving Sequence...</>
            ) : editingCampaignId ? (
              existingCampaignStatus === 'draft' ? (
                <><Send size={18} /> Launch Outreach Sequence ({totalRecipientCount} Recipients)</>
              ) : (
                <><Save size={18} /> Save & Update Sequence</>
              )
            ) : scheduledAt ? (
              <><Clock size={18} /> Schedule Outreach Launch</>
            ) : (
              <><Send size={18} /> Launch Outreach Sequence ({totalRecipientCount} Recipients)</>
            )}
          </button>
        </div>
      </div>

      {/* Spintax Samples Modal */}
      {spintaxSamples && (
        <div className="modal-backdrop" onClick={() => setSpintaxSamples(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Shuffle size={20} style={{ color: '#8B9A6E' }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Spintax Output Variations</h3>
              </div>
              <button onClick={() => setSpintaxSamples(null)} style={{ background: 'none', border: 'none', color: '#B8CBD0', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#B8CBD0', marginBottom: '16px' }}>
              Every single recipient receives a dynamically generated variation, preventing email fingerprinting.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {spintaxSamples.map((sample, idx) => (
                <div key={idx} style={{ background: 'rgba(15, 23, 42, 0.7)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#8B9A6E', fontWeight: 700, marginBottom: '6px' }}>
                    Recipient #{idx + 1} Variation:
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#e2e8f0', whiteSpace: 'pre-wrap', lineHeight: '1.5' }}>
                    {sample}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setSpintaxSamples(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
