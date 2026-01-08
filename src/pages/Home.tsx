import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Mail,
  Send,
  ArrowLeft,
  Edit,
  Loader2,
  CheckCircle,
  AlertCircle,
  User,
  Clock,
  Sparkles,
  RefreshCw
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// Agent ID from orchestrator
const AGENT_ID = "695fcb395e0239738a8364fb"

// TypeScript interfaces from response schema
interface EmailResult {
  action: string
  subject: string
  body: string
  recipient: string
  tone: string
  send_confirmation: string
}

interface EmailResponse extends NormalizedAgentResponse {
  result: EmailResult
}

interface SentEmail {
  id: string
  recipient: string
  subject: string
  body: string
  tone: string
  timestamp: Date
  status: 'sent' | 'draft'
}

// Tone options
const TONE_OPTIONS = [
  { value: 'professional', label: 'Professional', color: 'bg-blue-100 text-blue-700 hover:bg-blue-200' },
  { value: 'friendly', label: 'Friendly', color: 'bg-green-100 text-green-700 hover:bg-green-200' },
  { value: 'casual', label: 'Casual', color: 'bg-purple-100 text-purple-700 hover:bg-purple-200' },
  { value: 'persuasive', label: 'Persuasive', color: 'bg-orange-100 text-orange-700 hover:bg-orange-200' }
]

export default function Home() {
  // Navigation state
  const [currentView, setCurrentView] = useState<'dashboard' | 'compose'>('dashboard')

  // Form state
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [intent, setIntent] = useState('')
  const [selectedTone, setSelectedTone] = useState('professional')

  // Draft state
  const [draft, setDraft] = useState<EmailResult | null>(null)
  const [editedBody, setEditedBody] = useState('')
  const [editedSubject, setEditedSubject] = useState('')
  const [isEditing, setIsEditing] = useState(false)

  // Refinement state
  const [refinementInput, setRefinementInput] = useState('')

  // UI state
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Sent emails state (with sample data)
  const [sentEmails, setSentEmails] = useState<SentEmail[]>([
    {
      id: '1',
      recipient: 'john@company.com',
      subject: 'Thank you for yesterday\'s meeting',
      body: 'Hi John,\n\nThank you for taking the time to meet with me yesterday...',
      tone: 'professional',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      status: 'sent'
    },
    {
      id: '2',
      recipient: 'sarah@startup.io',
      subject: 'Proposal - Marketing Collaboration',
      body: 'Hello Sarah,\n\nI hope this email finds you well. I wanted to reach out...',
      tone: 'persuasive',
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
      status: 'sent'
    },
    {
      id: '3',
      recipient: 'mike@agency.com',
      subject: 'Follow-up: Website Redesign',
      body: 'Hey Mike,\n\nJust wanted to follow up on our conversation about...',
      tone: 'friendly',
      timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      status: 'sent'
    }
  ])

  // Email validation
  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  }

  // Word count
  const getWordCount = (text: string) => {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length
  }

  // Format timestamp
  const formatTimestamp = (date: Date) => {
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (hours < 1) return 'Just now'
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`
    if (days === 1) return '1 day ago'
    return `${days} days ago`
  }

  // Generate email draft
  const handleGenerate = async () => {
    setError(null)
    setSuccess(null)

    if (!recipient || !isValidEmail(recipient)) {
      setError('Please enter a valid recipient email address')
      return
    }

    if (!intent.trim()) {
      setError('Please describe the purpose of your email')
      return
    }

    setLoading(true)

    try {
      // Build message for agent
      const message = `Generate an email with the following details:
Recipient: ${recipient}
${subject ? `Subject: ${subject}` : 'Subject: (please generate an appropriate subject)'}
Tone: ${selectedTone}
Intent: ${intent}`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response) {
        const emailData = result.response as EmailResponse

        if (emailData.status === 'success' && emailData.result) {
          setDraft(emailData.result)
          setEditedSubject(emailData.result.subject)
          setEditedBody(emailData.result.body)
          setIsEditing(false)
          setSuccess('Email draft generated successfully!')
        } else {
          setError(emailData.message || 'Failed to generate email draft')
        }
      } else {
        setError(result.error || 'Failed to generate email')
      }
    } catch (err) {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Refine draft
  const handleRefine = async () => {
    if (!refinementInput.trim() || !draft) return

    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      const message = `Refine this email based on the following instruction: ${refinementInput}

Current email:
Subject: ${editedSubject}
Body: ${editedBody}

Keep the same tone (${selectedTone}) and recipient (${recipient}).`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response) {
        const emailData = result.response as EmailResponse

        if (emailData.status === 'success' && emailData.result) {
          setDraft(emailData.result)
          setEditedSubject(emailData.result.subject)
          setEditedBody(emailData.result.body)
          setRefinementInput('')
          setSuccess('Email refined successfully!')
        } else {
          setError(emailData.message || 'Failed to refine email')
        }
      } else {
        setError(result.error || 'Failed to refine email')
      }
    } catch (err) {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Send email
  const handleSend = async () => {
    if (!draft) return

    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      const message = `Send this email:
To: ${recipient}
Subject: ${editedSubject}
Body: ${editedBody}

Please send via Gmail.`

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response) {
        const emailData = result.response as EmailResponse

        if (emailData.status === 'success') {
          // Add to sent emails
          const newEmail: SentEmail = {
            id: Date.now().toString(),
            recipient,
            subject: editedSubject,
            body: editedBody,
            tone: selectedTone,
            timestamp: new Date(),
            status: 'sent'
          }
          setSentEmails([newEmail, ...sentEmails])

          // Reset form
          setRecipient('')
          setSubject('')
          setIntent('')
          setSelectedTone('professional')
          setDraft(null)
          setEditedBody('')
          setEditedSubject('')
          setRefinementInput('')

          setSuccess(emailData.result.send_confirmation || 'Email sent successfully!')

          // Return to dashboard after 2 seconds
          setTimeout(() => {
            setCurrentView('dashboard')
            setSuccess(null)
          }, 2000)
        } else {
          setError(emailData.message || 'Failed to send email')
        }
      } else {
        setError(result.error || 'Failed to send email')
      }
    } catch (err) {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Header component
  function Header() {
    return (
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center">
                <Mail className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Smart Email Assistant</h1>
                <p className="text-xs text-gray-500">AI-Powered Email Composer</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-xs">
                <Sparkles className="h-3 w-3 mr-1" />
                AI Enabled
              </Badge>
              <Avatar>
                <AvatarFallback className="bg-gradient-to-br from-indigo-100 to-blue-100 text-indigo-700">
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            </div>
          </div>
        </div>
      </header>
    )
  }

  // Dashboard view
  function Dashboard() {
    const todayEmails = sentEmails.filter(email => {
      const today = new Date()
      return email.timestamp.toDateString() === today.toDateString()
    })

    const thisWeekEmails = sentEmails.filter(email => {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      return email.timestamp >= weekAgo
    })

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Hero Action Card */}
        <Card className="mb-8 border-0 shadow-lg bg-gradient-to-br from-indigo-500 to-blue-500 text-white">
          <CardContent className="p-8">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                    <Mail className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold">Compose New Email</h2>
                    <p className="text-indigo-100 text-sm">Let AI help you write the perfect email</p>
                  </div>
                </div>
                <Button
                  onClick={() => setCurrentView('compose')}
                  size="lg"
                  className="bg-white text-indigo-600 hover:bg-indigo-50 font-semibold shadow-md"
                >
                  <Send className="h-4 w-4 mr-2" />
                  Start Composing
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 mb-1">Sent Today</p>
                  <p className="text-3xl font-bold text-gray-900">{todayEmails.length}</p>
                </div>
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 mb-1">This Week</p>
                  <p className="text-3xl font-bold text-gray-900">{thisWeekEmails.length}</p>
                </div>
                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <Mail className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sent Emails List */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Emails</CardTitle>
            <CardDescription>Your sent email history</CardDescription>
          </CardHeader>
          <CardContent>
            {sentEmails.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-20 h-20 rounded-full bg-gray-100 mx-auto mb-4 flex items-center justify-center">
                  <Mail className="h-10 w-10 text-gray-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No emails sent yet</h3>
                <p className="text-gray-500 mb-4">Start by composing your first AI-powered email</p>
                <Button onClick={() => setCurrentView('compose')} variant="outline">
                  <Send className="h-4 w-4 mr-2" />
                  Compose Email
                </Button>
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-3">
                  {sentEmails.map((email) => (
                    <Card key={email.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-gray-900">{email.subject}</h4>
                              <Badge variant="outline" className="text-xs">
                                {email.tone}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 mb-1">To: {email.recipient}</p>
                            <p className="text-sm text-gray-500 line-clamp-2">{email.body}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs text-gray-500">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatTimestamp(email.timestamp)}
                          </div>
                          <Badge variant="secondary" className="bg-green-100 text-green-700">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Sent
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  // Compose view
  function ComposeView() {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back button */}
        <Button
          variant="ghost"
          onClick={() => setCurrentView('dashboard')}
          className="mb-6 text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Dashboard
        </Button>

        {/* Notifications */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="mb-6 border-green-200 bg-green-50 text-green-800">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input Form - Left Column */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Compose Email</CardTitle>
                <CardDescription>Fill in the details and let AI draft your email</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Recipient */}
                <div className="space-y-2">
                  <Label htmlFor="recipient">Recipient Email *</Label>
                  <Input
                    id="recipient"
                    type="email"
                    placeholder="john@example.com"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    className={!recipient ? '' : isValidEmail(recipient) ? 'border-green-500' : 'border-red-500'}
                  />
                  {recipient && !isValidEmail(recipient) && (
                    <p className="text-xs text-red-500">Please enter a valid email address</p>
                  )}
                </div>

                {/* Subject */}
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject (Optional)</Label>
                  <Input
                    id="subject"
                    placeholder="AI will generate if left empty"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                  <p className="text-xs text-gray-500">Leave empty to let AI generate a subject</p>
                </div>

                {/* Intent */}
                <div className="space-y-2">
                  <Label htmlFor="intent">Email Purpose / Context *</Label>
                  <Textarea
                    id="intent"
                    placeholder="Describe what you want to communicate (e.g., 'Thank them for the meeting and schedule a follow-up next week')"
                    value={intent}
                    onChange={(e) => setIntent(e.target.value)}
                    rows={5}
                    className="resize-none"
                  />
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>{getWordCount(intent)} words</span>
                    <span>{intent.length} characters</span>
                  </div>
                </div>

                {/* Tone Selector */}
                <div className="space-y-2">
                  <Label>Tone *</Label>
                  <div className="flex flex-wrap gap-2">
                    {TONE_OPTIONS.map((tone) => (
                      <button
                        key={tone.value}
                        onClick={() => setSelectedTone(tone.value)}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                          selectedTone === tone.value
                            ? tone.color + ' ring-2 ring-offset-2 ring-indigo-500'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {tone.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Generate Button */}
                <Button
                  onClick={handleGenerate}
                  disabled={loading || !recipient || !isValidEmail(recipient) || !intent.trim()}
                  className="w-full bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-600 hover:to-blue-600 text-white font-semibold"
                  size="lg"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate Email
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Preview Panel - Right Column */}
          <div className="space-y-6">
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Email Preview</CardTitle>
                <CardDescription>
                  {draft ? 'Review and edit your draft' : 'Your generated email will appear here'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!draft ? (
                  <div className="text-center py-12">
                    <div className="w-20 h-20 rounded-full bg-gray-100 mx-auto mb-4 flex items-center justify-center">
                      <Mail className="h-10 w-10 text-gray-400" />
                    </div>
                    <p className="text-gray-500">Generate an email to see the preview</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Email metadata */}
                    <div className="space-y-2 pb-4 border-b">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-500">To:</span>
                        <span className="text-sm text-gray-900">{recipient}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-500">Tone:</span>
                        <Badge variant="outline" className="text-xs">{selectedTone}</Badge>
                      </div>
                    </div>

                    {/* Subject */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="preview-subject">Subject</Label>
                        {!isEditing && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsEditing(true)}
                          >
                            <Edit className="h-3 w-3 mr-1" />
                            Edit
                          </Button>
                        )}
                      </div>
                      {isEditing ? (
                        <Input
                          id="preview-subject"
                          value={editedSubject}
                          onChange={(e) => setEditedSubject(e.target.value)}
                          className="font-semibold"
                        />
                      ) : (
                        <p className="font-semibold text-gray-900 p-2 bg-gray-50 rounded">{editedSubject}</p>
                      )}
                    </div>

                    {/* Body */}
                    <div className="space-y-2">
                      <Label htmlFor="preview-body">Body</Label>
                      {isEditing ? (
                        <Textarea
                          id="preview-body"
                          value={editedBody}
                          onChange={(e) => setEditedBody(e.target.value)}
                          rows={12}
                          className="resize-none font-normal"
                        />
                      ) : (
                        <ScrollArea className="h-[300px]">
                          <div className="whitespace-pre-wrap text-sm text-gray-700 p-4 bg-gray-50 rounded">
                            {editedBody}
                          </div>
                        </ScrollArea>
                      )}
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>{getWordCount(editedBody)} words</span>
                        <span>{editedBody.length} characters</span>
                      </div>
                    </div>

                    {isEditing && (
                      <Button
                        variant="outline"
                        onClick={() => setIsEditing(false)}
                        className="w-full"
                      >
                        Done Editing
                      </Button>
                    )}

                    <Separator />

                    {/* Refinement */}
                    <div className="space-y-2">
                      <Label htmlFor="refinement">Quick Refinement</Label>
                      <div className="flex gap-2">
                        <Input
                          id="refinement"
                          placeholder="e.g., Make it shorter, Add urgency, More formal..."
                          value={refinementInput}
                          onChange={(e) => setRefinementInput(e.target.value)}
                        />
                        <Button
                          onClick={handleRefine}
                          disabled={loading || !refinementInput.trim()}
                          variant="outline"
                        >
                          {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <RefreshCw className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Send Button */}
                    <Button
                      onClick={handleSend}
                      disabled={loading}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                      size="lg"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4 mr-2" />
                          Send Email
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      {currentView === 'dashboard' ? <Dashboard /> : <ComposeView />}
    </div>
  )
}
